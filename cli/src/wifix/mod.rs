mod connectivity;
#[cfg(unix)]
mod daemon;
#[cfg(unix)]
mod log;
pub(crate) mod dns;
mod network;
#[cfg(unix)]
mod watch;

use crate::cli::WifixCommand;
use crate::common::{credentials, sel, CliResult};
use connectivity::{probe, verify, Connectivity};
use network::Network;
use reqwest::blocking::Client;
use scraper::Html;
use std::net::{Ipv4Addr, SocketAddr};
use std::time::{Duration, Instant};
use url::Url;

const PORTAL_HOST: &str = "auth.iiitkottayam.ac.in";
const PORTAL_BASE: &str = "https://auth.iiitkottayam.ac.in:1442";
const LOGIN_PATH: &str = "/login?0330598d1f22608a";
const LOGOUT_PATH: &str = "/logout?0307020009020400";
pub(crate) fn run(command: Option<WifixCommand>) -> CliResult<()> {
    #[cfg(unix)]
    {
        match command {
            Some(WifixCommand::Daemon) => return daemon::run(),
            Some(WifixCommand::Pause) => return ask_daemon("pause", None),
            Some(WifixCommand::Resume) => return ask_daemon("resume", None),
            Some(WifixCommand::Check) => return ask_daemon("check", None),
            Some(WifixCommand::Log { count }) => {
                let now = std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .map(|d| d.as_secs())
                    .unwrap_or(0);
                return log::show(count, now);
            }
            Some(WifixCommand::Status) => {
                if let Some(status) = daemon_status() {
                    println!("{}", describe(&status));
                    return Ok(());
                }
            }
            Some(WifixCommand::Logout) if daemon_status().is_some() => return ask_daemon("logout", Some("out")),
            Some(WifixCommand::Login) | None if daemon_status().is_some() => return ask_daemon("login", Some("in")),
            _ => {}
        }
    }
    #[cfg(not(unix))]
    if matches!(command, Some(WifixCommand::Daemon | WifixCommand::Pause | WifixCommand::Resume | WifixCommand::Check | WifixCommand::Log { .. })) {
        return Err("The WiFix daemon runs on Linux.".into());
    }
    once(command)
}

/// The running daemon's status, if one is running.
#[cfg(unix)]
fn daemon_status() -> Option<serde_json::Value> {
    std::os::unix::net::UnixStream::connect(daemon::socket_path()).ok()?;
    serde_json::from_slice(&std::fs::read(daemon::status_path()).ok()?).ok()
}

#[cfg(unix)]
fn describe(status: &serde_json::Value) -> String {
    let text = |key: &str| status.get(key).and_then(|v| v.as_str()).unwrap_or("");
    let mut line = text("message").to_string();
    if !text("network").is_empty() {
        line.push_str(&format!(" · {} ({})", text("network"), text("interface")));
    }
    let cutoff = status.get("cutoffAt").and_then(|v| v.as_u64()).unwrap_or(0);
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    if text("state") == "in" && cutoff > now {
        let minutes = (cutoff - now) / 60;
        line.push_str(&if minutes >= 60 {
            format!(" · {} h left", (minutes + 30) / 60)
        } else {
            format!(" · {} min left", minutes.max(1))
        });
    }
    line
}

/// Hands a command to the daemon and, for login and logout, waits for its result.
#[cfg(unix)]
fn ask_daemon(command: &str, expect: Option<&str>) -> CliResult<()> {
    let before = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    if !daemon::send(command) {
        return Err("The WiFix daemon is not running; start it with `bunkialo setup`.".into());
    }
    let Some(expect) = expect else {
        println!("WiFix daemon: {command}");
        return Ok(());
    };
    let deadline = Instant::now() + Duration::from_secs(45);
    while Instant::now() < deadline {
        std::thread::sleep(Duration::from_millis(250));
        let Some(status) = daemon_status() else { continue };
        let fresh = status.get("updatedAt").and_then(|v| v.as_u64()).unwrap_or(0) >= before;
        let state = status.get("state").and_then(|v| v.as_str()).unwrap_or("");
        if fresh && state != "checking" {
            println!("{}", describe(&status));
            return if state == expect { Ok(()) } else { Err("The campus portal did not reach that state.".into()) };
        }
    }
    Err("The WiFix daemon did not answer in time; see `journalctl --user -u bunkialo-wifix`.".into())
}

/// Talks to the portal directly, when no daemon is running.
fn once(command: Option<WifixCommand>) -> CliResult<()> {
    let (mut network, mut portal_address) = locate()?;
    let mut refreshes = 0;
    let before = loop {
        println!(
            "Campus {}: {} ({}, {})",
            network.link.label(),
            network.name,
            network.interface,
            network.address
        );
        let state = probe(&network);
        if network::unchanged(&network)? {
            break state;
        }
        if refreshes >= 1 {
            return Err(
                "The network changed repeatedly during the check. Wait for it to settle, then retry."
                    .into(),
            );
        }
        eprintln!("The network changed during the check; finding the campus portal again before any portal action.");
        (network, portal_address) = locate()?;
        refreshes += 1;
    };
    match command {
        Some(WifixCommand::Status) => {
            println!(
                "Campus network status: {}",
                match before {
                    Connectivity::Online => "online",
                    Connectivity::Captive => "campus login required",
                    Connectivity::Unavailable => "connectivity check unavailable",
                }
            );
            if before == Connectivity::Unavailable {
                Err("Could not establish campus network connectivity.".into())
            } else {
                Ok(())
            }
        }
        Some(WifixCommand::Logout) => {
            if before == Connectivity::Captive {
                println!("The campus network is already logged out.");
                return Ok(());
            }
            let portal = portal_client(&network, portal_address)?;
            logout(&portal, &network, None)
        }
        _ => {
            if before == Connectivity::Online {
                println!("The campus network is already online.");
                return Ok(());
            }
            let portal = portal_client(&network, portal_address)?;
            let (username, password) = credentials("lms")?;
            login(&portal, &network, &username, &password).map(|_| ())
        }
    }
}

/// Why no campus portal was found.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Missing {
    NoLink,
    /// A link is up without an IPv4 address.
    NoAddress,
    /// Every DNS server answered, and none knows the portal.
    NotCampus,
    /// DNS did not answer, so the network may still be campus.
    Silent,
}

/// Only the daemon looks past the message, and it does not run on Windows.
#[cfg_attr(not(unix), allow(dead_code))]
#[derive(Debug)]
struct LocateError {
    missing: Missing,
    /// The links whose DNS stayed silent.
    silent: Vec<Network>,
    message: String,
}

impl From<LocateError> for String {
    fn from(error: LocateError) -> String {
        error.message
    }
}

/// The first connected link behind the campus portal. The portal host only
/// resolves through campus DNS, so this works for any SSID and for Ethernet.
fn locate() -> Result<(Network, Ipv4Addr), LocateError> {
    let failed = |missing, message: String| LocateError { missing, silent: Vec::new(), message };
    let networks = network::discover().map_err(|error| failed(Missing::NoLink, error))?;
    if networks.is_empty() {
        return Err(if network::awaiting_address() {
            failed(Missing::NoAddress, "The network has not given this laptop an IPv4 address yet; no network settings were changed.".into())
        } else {
            failed(Missing::NoLink, "Connect to campus Wi-Fi or Ethernet first; no network settings were changed.".into())
        });
    }
    let mut failures = Vec::new();
    let mut silent = Vec::new();
    for network in networks {
        match dns::resolve(&network, PORTAL_HOST, Instant::now() + Duration::from_secs(6)) {
            Ok(address) => return Ok((network, address)),
            Err(error) => {
                let no_answer = matches!(error, dns::Failure::Silent(_));
                failures.push(format!("{} {}: {}", network.link.label(), network.interface, error.message()));
                if no_answer {
                    silent.push(network);
                }
            }
        }
    }
    Err(LocateError {
        missing: if silent.is_empty() { Missing::NotCampus } else { Missing::Silent },
        silent,
        message: format!(
            "No connected network reaches the campus portal; no network settings were changed. {}",
            failures.join("; ")
        ),
    })
}

fn portal_client(network: &Network, address: Ipv4Addr) -> CliResult<Client> {
    network.ensure_route(address)?;
    connectivity::builder(network)
        .resolve(PORTAL_HOST, SocketAddr::from((address, 1442)))
        // Network DNS picks the address, so only the certificate proves this is the
        // campus portal and not a network posing as it. Keep verification on.
        .cookie_store(true)
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|_| "Could not initialize campus portal connection.".into())
}

/// What FortiGate's page after a login or keepalive says about the session.
#[derive(Debug, Default, PartialEq)]
struct SessionPage {
    countdown: Option<u64>,
    keepalive_url: Option<String>,
    logout_url: Option<String>,
}

fn login(portal: &Client, network: &Network, username: &str, password: &str) -> CliResult<SessionPage> {
    let response = portal
        .get(format!("{PORTAL_BASE}{LOGIN_PATH}"))
        .send()
        .map_err(|error| {
            format!(
                "Campus portal login page could not be reached: {}",
                connectivity::request_error(error)
            )
        })?;
    if !response.status().is_success() {
        return Err(format!(
            "Campus login page returned HTTP {}.",
            response.status()
        ));
    }
    let body = connectivity::read_body(response)?;
    let (magic, redirect) = login_fields(&body)?;
    let mut fields = vec![
        ("magic", magic.as_str()),
        ("username", username),
        ("password", password),
    ];
    if let Some(redirect) = redirect.as_deref() {
        fields.push(("4Tredir", redirect));
    }
    let response = portal
        .post(format!("{PORTAL_BASE}/"))
        .form(&fields)
        .send()
        .map_err(|_| "Campus portal login request failed. Credentials were not logged.")?;
    if response.status().is_client_error() || response.status().is_server_error() {
        return Err(format!("Campus login returned HTTP {}.", response.status()));
    }
    let session = follow_session(portal, response);
    verify(network, Connectivity::Online)?;
    println!("Campus login verified: internet access is available.");
    Ok(session)
}

/// FortiGate answers a login with its keepalive page, directly or through a
/// redirect: a countdown and the URL that refreshes the session before it ends.
fn follow_session(portal: &Client, response: reqwest::blocking::Response) -> SessionPage {
    let location = response
        .headers()
        .get(reqwest::header::LOCATION)
        .and_then(|value| value.to_str().ok())
        .map(str::to_owned);
    let body = connectivity::read_body(response).unwrap_or_default();
    let mut session = session_page(&body);
    let next = location.or_else(|| page_redirect(&body)).and_then(|url| portal_url(&url));
    if let Some(next) = next {
        if next.contains("/keepalive?") {
            session.keepalive_url.get_or_insert(next.clone());
        }
        if let Ok(page) = portal.get(&next).send().and_then(|r| r.error_for_status()) {
            if let Ok(body) = connectivity::read_body(page) {
                let followed = session_page(&body);
                session.countdown = followed.countdown.or(session.countdown);
                session.keepalive_url = followed.keepalive_url.or(session.keepalive_url);
                session.logout_url = followed.logout_url.or(session.logout_url);
            }
        }
    }
    session
}

/// Loads the keepalive URL; the session is still ours when the portal answers
/// with its keepalive page rather than the login form.
#[cfg(unix)]
fn keepalive(portal: &Client, url: &str) -> CliResult<Option<u64>> {
    let response = portal
        .get(url)
        .send()
        .map_err(|error| format!("Keepalive failed: {}", connectivity::request_error(error)))?;
    if response.status().as_u16() != 200 {
        return Err(format!("Keepalive returned HTTP {}.", response.status()));
    }
    let body = connectivity::read_body(response)?;
    if login_fields(&body).is_ok() {
        return Err("The portal session ended; it asks for a login again.".into());
    }
    Ok(session_page(&body).countdown)
}

fn session_page(body: &str) -> SessionPage {
    let number = |pattern: &str| {
        regex::Regex::new(pattern).ok()?.captures(body)?.get(1)?.as_str().parse::<u64>().ok()
    };
    let countdown = number(r"countDownTime\s*=\s*(\d+)")
        .or_else(|| number(r"(?i)countdown\w*\s*[=:]\s*(\d+)"))
        .filter(|seconds| (10..=86_400).contains(seconds));
    let link = |path: &str| {
        let pattern = format!(r#"["'(=]([^"'()\s]*?/{path}\?[0-9A-Za-z]+)"#);
        regex::Regex::new(&pattern)
            .ok()?
            .captures_iter(body)
            .find_map(|captures| portal_url(captures.get(1)?.as_str()))
    };
    SessionPage { countdown, keepalive_url: link("keepalive"), logout_url: link("logout") }
}

/// A JavaScript or meta-refresh redirect, as FortiGate's intercept pages send.
fn page_redirect(body: &str) -> Option<String> {
    for pattern in [
        r#"window\.location(?:\.href)?\s*=\s*["']([^"']+)["']"#,
        r#"(?i)http-equiv=["']?refresh["']?[^>]*url=([^"'>\s]+)"#,
    ] {
        if let Some(found) = regex::Regex::new(pattern).ok()?.captures(body).and_then(|c| c.get(1)) {
            return Some(found.as_str().to_string());
        }
    }
    None
}

/// An absolute URL on the portal host (any port), or nothing.
fn portal_url(raw: &str) -> Option<String> {
    let url = Url::parse(PORTAL_BASE).ok()?.join(raw).ok()?;
    (matches!(url.scheme(), "https" | "http")
        && url.host_str() == Some(PORTAL_HOST)
        && url.username().is_empty()
        && url.password().is_none())
    .then(|| url.to_string())
}

fn login_fields(body: &str) -> CliResult<(String, Option<String>)> {
    let html = Html::parse_document(body);
    let form = html
        .select(&sel("form"))
        .find(|form| form.select(&sel("input[name=magic]")).next().is_some())
        .ok_or("Campus portal did not return its login form; no credentials were sent.")?;
    if let Some(action) = form.value().attr("action") {
        let destination = Url::parse(PORTAL_BASE)
            .unwrap()
            .join(action)
            .map_err(|_| "Campus portal returned an invalid form action.")?;
        if destination.scheme() != "https"
            || destination.host_str() != Some(PORTAL_HOST)
            || destination.port_or_known_default() != Some(1442)
            || !destination.username().is_empty()
            || destination.password().is_some()
        {
            return Err("Campus portal returned a form outside its official origin; no credentials were sent.".into());
        }
    }
    let value = |name: &str| {
        form.select(&sel(&format!("input[name=\"{name}\"]")))
            .next()
            .and_then(|input| input.value().attr("value"))
            .map(str::to_owned)
    };
    let magic = value("magic")
        .filter(|value| !value.is_empty())
        .ok_or("Campus login form has no magic token; no credentials were sent.")?;
    Ok((magic, value("4Tredir")))
}

fn logout(portal: &Client, network: &Network, url: Option<&str>) -> CliResult<()> {
    let response = portal
        .get(url.map(str::to_owned).unwrap_or_else(|| format!("{PORTAL_BASE}{LOGOUT_PATH}")))
        .send()
        .map_err(|_| "Campus portal logout request failed.")?;
    if response.status().is_client_error() || response.status().is_server_error() {
        return Err(format!(
            "Campus logout returned HTTP {}.",
            response.status()
        ));
    }
    verify(network, Connectivity::Captive)?;
    println!("Campus logout verified: portal login is required again. The network stays connected.");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    // FortiOS keepalive page, as the portal returns it after a login.
    const KEEPALIVE: &str = r#"<html><head><script language="JavaScript">
var countDownTime=28800 + 1;
function countdown() { countDownTime--; if (countDownTime <= 0) {
  window.location="https://auth.iiitkottayam.ac.in:1442/keepalive?0d0a0b0c0e0f0102"; return; } }
</script></head><body>Authentication Refresh in <b id="countdown"></b> seconds
<a href="https://auth.iiitkottayam.ac.in:1442/logout?0d0a0b0c0e0f0103">logout</a></body></html>"#;

    #[test]
    fn reads_countdown_keepalive_and_logout_from_the_session_page() {
        assert_eq!(
            session_page(KEEPALIVE),
            SessionPage {
                countdown: Some(28800),
                keepalive_url: Some("https://auth.iiitkottayam.ac.in:1442/keepalive?0d0a0b0c0e0f0102".into()),
                logout_url: Some("https://auth.iiitkottayam.ac.in:1442/logout?0d0a0b0c0e0f0103".into()),
            }
        );
        // Relative links resolve on the portal; other hosts and absurd countdowns are ignored.
        let page = session_page(r#"var countDownTime=3; <a href="/logout?ab">x</a> <a href="https://evil.example/keepalive?ab">y</a>"#);
        assert_eq!(page.countdown, None);
        assert_eq!(page.logout_url.as_deref(), Some("https://auth.iiitkottayam.ac.in:1442/logout?ab"));
        assert_eq!(page.keepalive_url, None);
    }

    #[test]
    fn follows_fortigate_javascript_redirects_only_to_the_portal() {
        let intercept = r#"<html><body><script language="JavaScript">window.location="https://auth.iiitkottayam.ac.in:1000/fgtauth?077bace770708a78";</script></body></html>"#;
        let target = page_redirect(intercept).unwrap();
        assert_eq!(portal_url(&target).as_deref(), Some("https://auth.iiitkottayam.ac.in:1000/fgtauth?077bace770708a78"));
        assert_eq!(portal_url("https://auth.iiitkottayam.ac.in.evil.example/x"), None);
        assert_eq!(portal_url("https://user@auth.iiitkottayam.ac.in:1442/x"), None);
    }
    #[test]
    fn parses_reordered_and_encoded_fields_and_rejects_foreign_action() {
        let body = r#"<form action="/"><input value="abc&amp;def" name="magic"><input name="4Tredir" value="https://example.com/?a=1&amp;b=2"></form>"#;
        assert_eq!(
            login_fields(body).unwrap(),
            (
                "abc&def".into(),
                Some("https://example.com/?a=1&b=2".into())
            )
        );
        assert!(
            login_fields(&body.replace("action=\"/\"", "action=\"https://evil.example\"")).is_err()
        );
        assert!(login_fields("<form><input name=magic value=''></form>").is_err());
    }
}
