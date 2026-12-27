//! `bunkialo wifix daemon`: keeps the campus portal logged in. NetworkManager
//! events and CLI commands arrive on one channel; between them the daemon
//! sleeps until `Watch` has something due. Status for the desktop goes to
//! `$XDG_RUNTIME_DIR/bunkialo/wifix.json`.

use super::connectivity::{probe, Connectivity};
use super::log::record;
use super::network::{is_virtual, unchanged, Link, Network};
use super::watch::{Action, Outcome, Reason, Session, State, Watch};
use super::{keepalive, locate, login, logout, portal_client, LocateError, Missing};
use crate::common::{runtime_dir, state_dir, CliResult};
use serde_json::json;
use std::fs;
use std::io::{BufRead, BufReader, Write};
use std::os::unix::net::{UnixListener, UnixStream};
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::sync::mpsc::{self, RecvTimeoutError, Sender};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

enum Message {
    Nm(String),
    Command(String),
}

pub(super) fn socket_path() -> PathBuf {
    runtime_dir().join("wifix.sock")
}

pub(super) fn status_path() -> PathBuf {
    runtime_dir().join("wifix.json")
}

fn session_path() -> PathBuf {
    state_dir().join("wifix-session.json")
}

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

/// Sends a command to a running daemon; false when none is listening.
pub(super) fn send(command: &str) -> bool {
    UnixStream::connect(socket_path())
        .and_then(|mut stream| stream.write_all(format!("{command}\n").as_bytes()))
        .is_ok()
}

pub(super) fn run() -> CliResult<()> {
    let dir = runtime_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("Could not create {}: {e}", dir.display()))?;
    let _lock = lock(&dir.join("wifix.lock"))?;
    let (tx, rx) = mpsc::channel();
    listen(tx.clone())?;
    monitor(tx);
    heal_connectivity_check();

    let mut daemon = Daemon {
        watch: Watch::new(load_session(), now()),
        saved: Session::default(),
        link: None,
        campus: None,
        message: String::new(),
        logged: State::Unknown,
        since: now(),
    };
    daemon.logged = daemon.watch.state;
    daemon.saved = daemon.watch.session.clone();
    record(now(), "start", json!({ "version": env!("CARGO_PKG_VERSION") }));
    loop {
        let mut t = now();
        while let Some(action) = daemon.watch.due(t) {
            daemon.perform(action);
            t = now();
        }
        daemon.persist();
        let wait = daemon.watch.wake_at(t).saturating_sub(t).max(1);
        match rx.recv_timeout(Duration::from_secs(wait)) {
            Ok(Message::Nm(line)) => {
                let tunnel = line.split_once(": ").is_some_and(|(device, _)| is_virtual(device));
                if daemon.watch.event(&line, tunnel, now()) {
                    record(now(), "network", json!({ "line": line }));
                }
            }
            Ok(Message::Command(command)) => daemon.command(command.trim()),
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return Err("WiFix daemon lost its event sources.".into()),
        }
    }
}

struct Daemon {
    watch: Watch,
    saved: Session,
    link: Option<(String, Link, String)>,
    /// The last link that resolved the portal.
    campus: Option<Network>,
    message: String,
    /// The last state written to the log, and since when.
    logged: State,
    since: u64,
}

impl Daemon {
    fn perform(&mut self, action: Action) {
        match action {
            Action::Check(reason) => self.check(reason),
            Action::Keepalive => self.keepalive(),
        }
        self.persist();
    }

    fn command(&mut self, command: &str) {
        record(now(), "command", json!({ "name": command }));
        match command {
            "login" => {
                let action = self.watch.login();
                self.perform(action);
            }
            "logout" => {
                self.watch.pause();
                self.logout();
            }
            "pause" => self.watch.pause(),
            "resume" => self.watch.resume(now()),
            "check" => self.watch.check_soon(now()),
            _ => {}
        }
        self.persist();
    }

    fn check(&mut self, reason: Reason) {
        if reason == Reason::Poll {
            heal_connectivity_check();
        }
        // Background checks while logged in stay quiet, so the desktop does not flicker.
        if self.watch.state != State::In || reason == Reason::Manual {
            self.watch.state = State::Checking;
            self.write_status();
        }
        let started = Instant::now();
        let (network, address) = match locate() {
            Ok(found) => found,
            Err(error) => {
                let outcome = absent(&error, self.campus.as_ref());
                self.message = match (&outcome, error.missing) {
                    (Outcome::NoAddress, _) => "Waiting for a network address · retrying",
                    (Outcome::Silent, _) => "Campus network is not answering · retrying",
                    (_, Missing::NoLink) => "Not connected to Wi-Fi or Ethernet",
                    _ => "",
                }
                .into();
                if outcome != Outcome::Silent {
                    self.link = None;
                }
                if error.missing == Missing::NotCampus {
                    self.campus = None;
                }
                if !matches!(reason, Reason::Burst | Reason::Poll) || self.watch.state != State::None {
                    record(now(), "check", json!({ "reason": reason, "outcome": outcome.name(), "ms": ms(started) }));
                }
                self.watch.checked(outcome, now());
                return;
            }
        };
        self.campus = Some(network.clone());
        self.link = Some((network.interface.clone(), network.link, network.name.clone()));
        let ip = network.address.to_string();
        let by_hand = reason == Reason::Manual;
        let outcome = match probe(&network) {
            Connectivity::Online => Outcome::Online,
            Connectivity::Captive if self.watch.session.paused => Outcome::Paused,
            // The Wi-Fi moved on while the checks waited: look again before sending a login.
            _ if !unchanged(&network).unwrap_or(false) => Outcome::Moved,
            Connectivity::Captive => self.login(&network, address, false),
            Connectivity::Unavailable if self.watch.session.paused => Outcome::Unknown,
            // Most likely weak Wi-Fi or a VPN reconnecting: check again first.
            Connectivity::Unavailable if !by_hand && !self.watch.doubts_session(&ip, now()) => Outcome::Unknown,
            // Still no answer directly or through a VPN while on campus: the
            // portal may have ended the session behind the VPN, so try to log in.
            // A failure stays "unavailable", as the internet may simply be down.
            Connectivity::Unavailable => match self.login(&network, address, !by_hand) {
                logged_in @ Outcome::LoggedIn { .. } => logged_in,
                _ => Outcome::Unknown,
            },
        };
        if matches!(outcome, Outcome::Online | Outcome::LoggedIn { .. }) {
            self.watch.session.address = ip;
        }
        // Routine checks that find the portal logged in would bury the rest.
        if !(matches!(reason, Reason::Burst | Reason::Poll) && outcome == Outcome::Online) {
            record(
                now(),
                "check",
                json!({ "reason": reason, "outcome": outcome.name(), "interface": network.interface, "ms": ms(started) }),
            );
        }
        self.message.clear();
        self.watch.checked(outcome, now());
    }

    /// `quiet` is a login on a guess, which the desktop need not hear about.
    fn login(&mut self, network: &Network, address: std::net::Ipv4Addr, quiet: bool) -> Outcome {
        let loud = self.watch.first_failure() && !quiet;
        // Never prompt: the daemon has no terminal.
        let (Some(username), Some(password)) =
            (crate::store::get("lms.username"), crate::store::get("lms.password"))
        else {
            self.message = "Run `bunkialo login` first".into();
            return Outcome::LoginFailed;
        };
        if loud {
            notify("Logging in to campus portal…", 1500);
        }
        let started = Instant::now();
        let result = portal_client(network, address)
            .and_then(|portal| login(&portal, network, &username, &password));
        match result {
            Ok(page) => {
                if !quiet {
                    notify("Campus portal logged in", 2500);
                }
                record(
                    now(),
                    "login",
                    json!({
                        "ok": true,
                        "ms": ms(started),
                        "countdown": page.countdown,
                        "keepalive": page.keepalive_url.is_some(),
                    }),
                );
                Outcome::LoggedIn {
                    countdown: page.countdown.unwrap_or(0),
                    keepalive_url: page.keepalive_url.unwrap_or_default(),
                    logout_url: page.logout_url.unwrap_or_default(),
                }
            }
            Err(error) => {
                record(now(), "login", json!({ "ok": false, "ms": ms(started), "error": error }));
                if loud {
                    notify("Campus portal login failed · retrying", 3500);
                }
                Outcome::LoginFailed
            }
        }
    }

    fn keepalive(&mut self) {
        let url = self.watch.session.keepalive_url.clone();
        let started = Instant::now();
        let result = locate().map_err(String::from).and_then(|(network, address)| {
            let portal = portal_client(&network, address)?;
            keepalive(&portal, &url)
        });
        match result {
            Ok(countdown) => {
                record(now(), "keepalive", json!({ "ok": true, "ms": ms(started), "countdown": countdown }));
                self.watch.refreshed(countdown, now());
            }
            Err(error) => {
                record(now(), "keepalive", json!({ "ok": false, "ms": ms(started), "error": error }));
                self.watch.session.keepalive_url.clear();
                self.check(Reason::Keepalive);
            }
        }
    }

    fn logout(&mut self) {
        let url = Some(self.watch.session.logout_url.clone()).filter(|url| !url.is_empty());
        let result = locate().map_err(String::from).and_then(|(network, address)| {
            let portal = portal_client(&network, address)?;
            logout(&portal, &network, url.as_deref())
        });
        let error = result.err();
        record(now(), "logout", json!({ "ok": error.is_none(), "error": error }));
        self.watch.logged_out();
    }

    fn persist(&mut self) {
        let state = self.watch.state;
        if state != State::Checking && state != self.logged {
            let t = now();
            record(t, "state", json!({ "from": self.logged, "to": state, "after": t.saturating_sub(self.since) }));
            self.logged = state;
            self.since = t;
        }
        if self.watch.session != self.saved {
            if let Err(error) = save_session(&self.watch.session) {
                eprintln!("WiFix: {error}");
            }
            self.saved = self.watch.session.clone();
        }
        self.write_status();
    }

    fn write_status(&self) {
        let w = &self.watch;
        let message = if !self.message.is_empty() {
            self.message.as_str()
        } else {
            match w.state {
                State::In => "Campus portal logged in",
                State::Checking => "Checking campus portal",
                State::Required => "Campus portal login failed · retrying",
                State::Out => "Campus portal logged out · auto-login off",
                State::None => "No campus portal on this network",
                State::Unknown => "Campus portal check unavailable · retrying",
            }
        };
        let (interface, kind, network) = match &self.link {
            Some((interface, link, name)) if w.state != State::None => (
                interface.as_str(),
                if *link == Link::Ethernet { "ethernet" } else { "wifi" },
                name.as_str(),
            ),
            _ => ("", "", ""),
        };
        let status = json!({
            "state": w.state,
            "message": message,
            "interface": interface,
            "kind": kind,
            "network": network,
            "paused": w.session.paused,
            "expiresAt": w.expires_at(),
            "keepaliveAt": w.keepalive_due(),
            "cutoffAt": w.cutoff_at(),
            "updatedAt": now(),
        });
        // One small in-place write keeps file watchers attached.
        if let Err(error) = fs::write(status_path(), format!("{status}\n")) {
            eprintln!("WiFix: could not write status: {error}");
        }
    }
}

/// What a missing portal means. Silence only counts as campus on the network
/// where the portal last resolved; elsewhere a mute DNS server is normal.
fn absent(error: &LocateError, campus: Option<&Network>) -> Outcome {
    match error.missing {
        Missing::NoAddress => Outcome::NoAddress,
        Missing::Silent
            if campus.is_some_and(|c| error.silent.iter().any(|n| n.interface == c.interface && n.name == c.name)) =>
        {
            Outcome::Silent
        }
        _ => Outcome::NoPortal,
    }
}

fn load_session() -> Session {
    fs::read(session_path())
        .ok()
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

fn save_session(session: &Session) -> CliResult<()> {
    let path = session_path();
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| format!("Could not create {}: {e}", dir.display()))?;
    }
    let staged = path.with_extension("json.tmp");
    fs::write(&staged, serde_json::to_vec_pretty(session).map_err(|e| e.to_string())?)
        .and_then(|_| fs::rename(&staged, &path))
        .map_err(|e| format!("Could not save {}: {e}", path.display()))
}

/// One daemon per user: an exclusive lock held for the process lifetime.
fn lock(path: &std::path::Path) -> CliResult<fs::File> {
    use std::os::unix::io::AsRawFd;
    let file = fs::OpenOptions::new()
        .create(true)
        .truncate(false)
        .write(true)
        .open(path)
        .map_err(|e| format!("Could not open {}: {e}", path.display()))?;
    // SAFETY: flock on a file descriptor this function owns.
    if unsafe { libc::flock(file.as_raw_fd(), libc::LOCK_EX | libc::LOCK_NB) } != 0 {
        return Err("Another WiFix daemon is already running.".into());
    }
    Ok(file)
}

fn listen(tx: Sender<Message>) -> CliResult<()> {
    let path = socket_path();
    let _ = fs::remove_file(&path);
    let listener = UnixListener::bind(&path).map_err(|e| format!("Could not listen on {}: {e}", path.display()))?;
    thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let mut line = String::new();
            // A bare connect is a liveness probe from the CLI.
            if BufReader::new(stream).read_line(&mut line).is_err() || line.trim().is_empty() {
                continue;
            }
            if tx.send(Message::Command(line)).is_err() {
                return;
            }
        }
    });
    Ok(())
}

/// `nmcli monitor`, restarted if it exits.
fn monitor(tx: Sender<Message>) {
    thread::spawn(move || loop {
        let child = Command::new("nmcli")
            .arg("monitor")
            .env("LC_ALL", "C")
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn();
        if let Ok(mut child) = child {
            if let Some(stdout) = child.stdout.take() {
                for line in BufReader::new(stdout).lines().map_while(Result::ok) {
                    if tx.send(Message::Nm(line)).is_err() {
                        let _ = child.kill();
                        return;
                    }
                }
            }
            let _ = child.wait();
        }
        thread::sleep(Duration::from_secs(5));
    });
}

/// NetworkManager's connectivity check is what reports a portal; something
/// on the desktop can switch it off at runtime.
fn heal_connectivity_check() {
    const ARGS: [&str; 4] = [
        "org.freedesktop.NetworkManager",
        "/org/freedesktop/NetworkManager",
        "org.freedesktop.NetworkManager",
        "ConnectivityCheckEnabled",
    ];
    let current = Command::new("busctl").arg("get-property").args(ARGS).output();
    if current.is_ok_and(|out| String::from_utf8_lossy(&out.stdout).trim() == "b false") {
        record(now(), "heal", json!({ "message": "NetworkManager's connectivity check was off; turned it on" }));
        let _ = Command::new("busctl").arg("set-property").args(ARGS).args(["b", "true"]).status();
    }
}

fn ms(started: Instant) -> u64 {
    started.elapsed().as_millis() as u64
}

fn notify(message: &str, millis: u32) {
    let _ = Command::new("notify-send")
        .args(["-a", "WiFix", "-t", &millis.to_string(), "-h", "string:x-canonical-private-synchronous:wifix", message])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status();
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::Ipv4Addr;

    fn network(name: &str, last: u8) -> Network {
        Network {
            interface: "wlan0".into(),
            name: name.into(),
            link: Link::Wifi,
            address: Ipv4Addr::new(10, 0, 0, last),
            dns: vec![Ipv4Addr::new(10, 0, 0, 1)],
        }
    }

    #[test]
    fn silence_is_campus_only_where_the_portal_was_seen() {
        let campus = network("Campus", 2);
        let missing = |missing, silent| LocateError { missing, silent, message: String::new() };
        // A new lease after a roam is still the same network.
        let roamed = missing(Missing::Silent, vec![network("Campus", 9)]);
        assert_eq!(absent(&roamed, Some(&campus)), Outcome::Silent);
        assert_eq!(absent(&roamed, None), Outcome::NoPortal);
        assert_eq!(absent(&missing(Missing::Silent, vec![network("Home", 2)]), Some(&campus)), Outcome::NoPortal);
        assert_eq!(absent(&missing(Missing::NotCampus, Vec::new()), Some(&campus)), Outcome::NoPortal);
        assert_eq!(absent(&missing(Missing::NoAddress, Vec::new()), Some(&campus)), Outcome::NoAddress);
    }
}
