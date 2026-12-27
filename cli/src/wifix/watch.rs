//! When the WiFix daemon checks, refreshes or logs back in. No I/O: the
//! daemon feeds it events and results and asks what is due, so the timing is
//! tested with a simulated clock.

use serde::{Deserialize, Serialize};

/// The portal ends a session 8 h after login when it gives no countdown.
pub(super) const HARD_SEC: u64 = 8 * 3600;
const POLL_SEC: u64 = 120;
const BURST_SEC: u64 = 3;
const BURST_BEFORE: u64 = 2;
const BURST_AFTER: u64 = 90;
const RETRY_MIN: u64 = 5;
const RETRY_MAX: u64 = 120;
/// Unanswered checks to sit out before doubting a session that should be live.
const PATIENCE: u32 = 2;
const LEAD_MIN: u64 = 10;
const LEAD_MAX: u64 = 120;

/// Kept across restarts in the state folder.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(super) struct Session {
    pub login_at: u64,
    pub refreshed_at: u64,
    /// FortiGate's `countDownTime`, in seconds; 0 when unknown.
    pub countdown: u64,
    pub keepalive_url: String,
    pub logout_url: String,
    /// The IPv4 address last seen online; the portal lets out addresses.
    pub address: String,
    /// A logout by hand: no automatic login until a login by hand or a link drop.
    pub paused: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub(super) enum State {
    Unknown,
    Checking,
    In,
    Required,
    Out,
    None,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub(super) enum Reason {
    Event,
    Retry,
    Poll,
    Burst,
    Manual,
    Keepalive,
}

#[derive(Debug, PartialEq, Eq)]
pub(super) enum Action {
    Check(Reason),
    Keepalive,
}

#[derive(Debug, PartialEq, Eq)]
pub(super) enum Outcome {
    NoPortal,
    Online,
    /// A login that verified; the portal's session page fills these in.
    LoggedIn { countdown: u64, keepalive_url: String, logout_url: String },
    /// Captive while auto-login is paused.
    Paused,
    LoginFailed,
    Unknown,
    /// Connected without an IPv4 address.
    NoAddress,
    /// A network known to be campus stopped answering DNS.
    Silent,
    /// The link changed during the check, so its result means nothing.
    Moved,
}

impl Outcome {
    /// For the log: never the session URLs, which carry the portal's tokens.
    pub fn name(&self) -> &'static str {
        match self {
            Outcome::NoPortal => "no portal",
            Outcome::Online => "online",
            Outcome::LoggedIn { .. } => "logged in",
            Outcome::Paused => "captive, paused",
            Outcome::LoginFailed => "login failed",
            Outcome::Unknown => "unavailable",
            Outcome::NoAddress => "no address",
            Outcome::Silent => "no answer",
            Outcome::Moved => "network changed",
        }
    }
}

pub(super) struct Watch {
    pub session: Session,
    pub state: State,
    failures: u32,
    /// Checks in a row that got no answer from anywhere.
    unanswered: u32,
    check_at: u64,
    retry_at: u64,
    next_poll: u64,
    burst_at: u64,
}

impl Watch {
    pub fn new(session: Session, now: u64) -> Self {
        Watch {
            session,
            state: State::Unknown,
            failures: 0,
            unanswered: 0,
            check_at: now,
            retry_at: 0,
            next_poll: 0,
            burst_at: 0,
        }
    }

    /// The first failure of a run notifies; retries stay quiet.
    pub fn first_failure(&self) -> bool {
        self.failures == 0
    }

    /// Whether silence is reason enough to log in. Weak Wi-Fi or a VPN that is
    /// reconnecting looks just like a lost session, so a live session on the
    /// same address first gets `PATIENCE` more checks.
    pub fn doubts_session(&self, address: &str, now: u64) -> bool {
        now >= self.expires_at() || self.session.address != address || self.unanswered >= PATIENCE
    }

    /// The portal's 8 h cutoff, counted from the login.
    pub fn cutoff_at(&self) -> u64 {
        if self.session.login_at > 0 { self.session.login_at + HARD_SEC } else { 0 }
    }

    /// When the internet is expected to drop: the countdown, capped by the cutoff.
    pub fn expires_at(&self) -> u64 {
        let s = &self.session;
        let soft = if s.countdown > 0 && s.refreshed_at > 0 { s.refreshed_at + s.countdown } else { 0 };
        match (soft, self.cutoff_at()) {
            (0, hard) => hard,
            (soft, 0) => soft,
            (soft, hard) => soft.min(hard),
        }
    }

    /// Refresh a tenth of the countdown early, 10 s to 2 min.
    pub fn keepalive_due(&self) -> u64 {
        let s = &self.session;
        if s.keepalive_url.is_empty() || s.countdown == 0 || s.refreshed_at == 0 {
            return 0;
        }
        let lead = (s.countdown / 10).clamp(LEAD_MIN, LEAD_MAX).min(s.countdown);
        s.refreshed_at + s.countdown - lead
    }

    fn keepalive_ready(&self) -> u64 {
        if self.state == State::In && !self.session.paused { self.keepalive_due() } else { 0 }
    }

    /// What to do now, if anything.
    pub fn due(&mut self, now: u64) -> Option<Action> {
        let ka = self.keepalive_ready();
        if ka > 0 && now >= ka {
            return Some(Action::Keepalive);
        }
        let exp = self.expires_at();
        if exp > 0 && !self.session.paused && now + BURST_BEFORE >= exp {
            if now >= exp + BURST_AFTER {
                // Past the cutoff watch: still online means the portal extended
                // the session, so the clock restarts; otherwise forget it.
                if self.state == State::In {
                    self.session.login_at = now;
                    if self.session.countdown > 0 {
                        self.session.refreshed_at = now;
                    }
                } else {
                    self.session.login_at = 0;
                    self.session.refreshed_at = 0;
                    self.session.countdown = 0;
                }
                self.burst_at = 0;
                return self.due(now);
            }
            if now >= self.burst_at {
                self.burst_at = now + BURST_SEC;
                return Some(Action::Check(Reason::Burst));
            }
        } else {
            self.burst_at = 0;
        }
        if self.check_at > 0 && now >= self.check_at {
            self.check_at = 0;
            self.next_poll = now + POLL_SEC;
            return Some(Action::Check(Reason::Event));
        }
        if self.retry_at > 0 && now >= self.retry_at {
            self.retry_at = 0;
            self.next_poll = now + POLL_SEC;
            return Some(Action::Check(Reason::Retry));
        }
        if now >= self.next_poll {
            self.next_poll = now + POLL_SEC;
            return Some(Action::Check(Reason::Poll));
        }
        None
    }

    /// When `due` next has something; the daemon sleeps until then or an event.
    pub fn wake_at(&self, now: u64) -> u64 {
        let exp = self.expires_at();
        let watch_from = if exp > 0 && !self.session.paused { exp.saturating_sub(BURST_BEFORE) } else { 0 };
        [self.check_at, self.retry_at, self.keepalive_ready(), self.burst_at, watch_from]
            .into_iter()
            .filter(|&at| at > now)
            .fold(self.next_poll.max(now + 1), u64::min)
    }

    /// Feeds one `nmcli monitor` line; true when it schedules a check. A line
    /// about a `tunnel` never counts as leaving the network.
    pub fn event(&mut self, line: &str, tunnel: bool, now: u64) -> bool {
        const WAKE: [&str; 4] = [
            "Connectivity is now 'portal'",
            "Connectivity is now 'limited'",
            "Connectivity is now 'none'",
            "is now the primary connection",
        ];
        if line.ends_with(": disconnected") {
            // A dropped link ends a logout by hand.
            self.session.paused &= tunnel;
            self.check_at = now + 1;
            true
        } else if (line.ends_with(": connected") || WAKE.iter().any(|w| line.contains(w))) && self.check_at == 0 {
            self.check_at = now + 1;
            true
        } else {
            false
        }
    }

    /// A login by hand: auto-login back on and an immediate check.
    pub fn login(&mut self) -> Action {
        self.session.paused = false;
        self.failures = 0;
        Action::Check(Reason::Manual)
    }

    pub fn pause(&mut self) {
        self.session.paused = true;
        self.retry_at = 0;
    }

    pub fn resume(&mut self, now: u64) {
        self.session.paused = false;
        self.check_at = now;
    }

    pub fn check_soon(&mut self, now: u64) {
        self.check_at = now;
    }

    pub fn logged_out(&mut self) {
        self.session.login_at = 0;
        self.session.refreshed_at = 0;
        self.session.countdown = 0;
        self.session.keepalive_url.clear();
        self.session.logout_url.clear();
        self.session.address.clear();
        self.state = State::Out;
    }

    pub fn checked(&mut self, outcome: Outcome, now: u64) {
        match outcome {
            Outcome::Unknown => self.unanswered += 1,
            // Moving between access points says nothing about the session.
            Outcome::NoAddress | Outcome::Silent | Outcome::Moved => {}
            _ => self.unanswered = 0,
        }
        match outcome {
            Outcome::NoPortal => {
                self.state = State::None;
                self.failures = 0;
                self.retry_at = 0;
            }
            Outcome::Online => {
                self.state = State::In;
                self.failures = 0;
                self.retry_at = 0;
                // Logged in elsewhere or before the daemon ran: start the clock now.
                if self.session.login_at == 0 {
                    self.session.login_at = now;
                }
            }
            Outcome::LoggedIn { countdown, keepalive_url, logout_url } => {
                self.state = State::In;
                self.failures = 0;
                self.retry_at = 0;
                self.session.login_at = now;
                self.session.refreshed_at = now;
                self.session.countdown = countdown;
                self.session.keepalive_url = keepalive_url;
                self.session.logout_url = logout_url;
            }
            Outcome::Paused => self.state = State::Out,
            Outcome::LoginFailed | Outcome::Unknown | Outcome::NoAddress | Outcome::Silent | Outcome::Moved => {
                self.state = if outcome == Outcome::LoginFailed { State::Required } else { State::Unknown };
                let delay = (RETRY_MIN << self.failures.min(5)).min(RETRY_MAX);
                self.failures += 1;
                self.retry_at = now + delay;
            }
        }
    }

    /// After a keepalive request: refreshed, or the session needs a check.
    pub fn refreshed(&mut self, countdown: Option<u64>, now: u64) {
        self.session.refreshed_at = now;
        if let Some(countdown) = countdown {
            self.session.countdown = countdown;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A realistic clock start: 0 means "unset" in a session.
    const T: u64 = 1_800_000_000;

    fn logged_in(countdown: u64) -> Outcome {
        Outcome::LoggedIn {
            countdown,
            keepalive_url: "https://portal/keepalive?1".into(),
            logout_url: "https://portal/logout?1".into(),
        }
    }

    /// Runs `due` from `from` to `to`, answering checks with `answer`.
    fn run(w: &mut Watch, from: u64, to: u64, mut answer: impl FnMut(&Action, u64) -> Option<Outcome>) -> Vec<(u64, Action)> {
        let mut log = Vec::new();
        let mut now = from;
        while now <= to {
            while let Some(action) = w.due(now) {
                if let Some(outcome) = answer(&action, now) {
                    w.checked(outcome, now);
                } else if action == Action::Keepalive {
                    w.refreshed(None, now);
                }
                log.push((now, action));
                assert!(log.len() < 10_000, "runaway loop");
            }
            now = w.wake_at(now).min(to + 1);
        }
        log
    }

    #[test]
    fn keepalive_lands_before_every_countdown_end() {
        let mut w = Watch::new(Session::default(), T);
        w.due(T);
        w.checked(logged_in(300), T);
        let log = run(&mut w, T + 1, T + 3600, |a, _| (*a != Action::Keepalive).then_some(Outcome::Online));
        let refreshes: Vec<u64> = log.iter().filter(|(_, a)| *a == Action::Keepalive).map(|(t, _)| *t - T).collect();
        // A 300 s countdown refreshes 30 s early: every 270 s, never past the end.
        assert_eq!(refreshes.first(), Some(&270));
        assert!(refreshes.windows(2).all(|w| w[1] - w[0] == 270), "{refreshes:?}");
        assert!(!log.iter().any(|(_, a)| *a == Action::Check(Reason::Burst)), "no cutoff watch while refreshing");
    }

    #[test]
    fn cutoff_watch_logs_back_in_within_a_burst_interval() {
        let mut w = Watch::new(Session::default(), T);
        w.due(T);
        w.checked(Outcome::Online, T); // no countdown known: the 8 h cutoff applies
        let mut relogin_at = 0;
        let log = run(&mut w, T + 1, T + HARD_SEC + 200, |a, now| match a {
            Action::Check(_) if now < T + HARD_SEC => Some(Outcome::Online),
            Action::Check(_) => {
                if relogin_at == 0 {
                    relogin_at = now;
                }
                Some(logged_in(0))
            }
            Action::Keepalive => None,
        });
        assert!(log.iter().any(|(t, a)| *a == Action::Check(Reason::Burst) && *t == T + HARD_SEC - 2));
        let gap = relogin_at - (T + HARD_SEC);
        assert!(gap <= BURST_SEC, "re-login {gap} s after the cutoff");
    }

    #[test]
    fn still_online_after_the_cutoff_restarts_the_clock() {
        let mut w = Watch::new(Session::default(), T);
        w.due(T);
        w.checked(Outcome::Online, T);
        run(&mut w, T + 1, T + HARD_SEC + BURST_AFTER + 5, |a, _| (*a != Action::Keepalive).then_some(Outcome::Online));
        let restarted = w.session.login_at - (T + HARD_SEC + BURST_AFTER);
        assert!(restarted <= BURST_SEC, "clock restarted {restarted} s after the watch window");
    }

    #[test]
    fn failures_back_off_to_two_minutes_and_only_the_first_is_loud() {
        let mut w = Watch::new(Session::default(), T);
        assert!(w.first_failure());
        let mut times = Vec::new();
        run(&mut w, T, T + 600, |a, now| {
            if let Action::Check(_) = a {
                times.push(now);
            }
            Some(Outcome::LoginFailed)
        });
        let gaps: Vec<u64> = times.windows(2).map(|w| w[1] - w[0]).collect();
        assert_eq!(&gaps[..6], &[5, 10, 20, 40, 80, 120], "{gaps:?}");
        assert_eq!(w.state, State::Required);
        assert!(!w.first_failure());
        w.checked(Outcome::Online, T + 700);
        assert!(w.first_failure());
    }

    #[test]
    fn logout_by_hand_pauses_until_the_link_drops() {
        let mut w = Watch::new(Session::default(), T);
        w.due(T);
        w.checked(Outcome::Online, T);
        w.pause();
        w.logged_out();
        w.event("Connectivity is now 'portal'", false, T + 10);
        assert_eq!(w.due(T + 11), Some(Action::Check(Reason::Event)));
        w.checked(Outcome::Paused, T + 11);
        assert_eq!(w.state, State::Out);
        assert!(w.session.paused);
        // A VPN coming up announces itself as "disconnected" first.
        w.event("CloudflareWARP: disconnected", true, T + 15);
        assert!(w.session.paused);
        w.event("wlp0s20f3: disconnected", false, T + 20);
        assert!(!w.session.paused);
        assert_eq!(w.due(T + 21), Some(Action::Check(Reason::Event)));
    }

    #[test]
    fn a_silent_campus_network_is_retried_in_seconds_not_at_the_next_poll() {
        let mut w = Watch::new(Session::default(), T);
        w.due(T);
        w.checked(Outcome::Online, T);
        w.event("Connectivity is now 'limited'", false, T + 10);
        assert_eq!(w.due(T + 11), Some(Action::Check(Reason::Event)));
        w.checked(Outcome::Silent, T + 11);
        assert_eq!(w.state, State::Unknown);
        assert_eq!(w.wake_at(T + 11), T + 11 + RETRY_MIN);
        assert_eq!(w.session.login_at, T, "the portal session outlives a roam");
    }

    #[test]
    fn a_stalled_connection_does_not_log_in_again_at_once() {
        let mut w = Watch::new(Session::default(), T);
        w.due(T);
        w.checked(logged_in(0), T);
        w.session.address = "10.0.0.2".into();
        // Roaming in between is not a sign of a lost session.
        for outcome in [Outcome::Unknown, Outcome::Moved, Outcome::Silent, Outcome::NoAddress] {
            assert!(!w.doubts_session("10.0.0.2", T + 60));
            w.checked(outcome, T + 60);
        }
        assert!(!w.doubts_session("10.0.0.2", T + 90));
        w.checked(Outcome::Unknown, T + 90);
        assert!(w.doubts_session("10.0.0.2", T + 120), "a session lost behind a VPN is still recovered");
        w.checked(Outcome::Online, T + 120);
        assert!(!w.doubts_session("10.0.0.2", T + 150));
    }

    #[test]
    fn a_new_address_or_an_ended_session_logs_in_at_the_first_silence() {
        let mut w = Watch::new(Session::default(), T);
        assert!(w.doubts_session("10.0.0.2", T), "no session known");
        w.checked(logged_in(0), T);
        w.session.address = "10.0.0.2".into();
        assert!(w.doubts_session("10.0.0.3", T + 60));
        assert!(!w.doubts_session("10.0.0.2", T + HARD_SEC - 1));
        assert!(w.doubts_session("10.0.0.2", T + HARD_SEC));
    }

    #[test]
    fn events_are_debounced_into_one_check() {
        let mut w = Watch::new(Session::default(), T);
        w.due(T);
        w.checked(Outcome::Online, T);
        w.event("wlp0s20f3: connected", false, T + 5);
        w.event("Connectivity is now 'portal'", false, T + 5);
        w.event("'IIITKottayam_5G' is now the primary connection", false, T + 5);
        assert_eq!(w.due(T + 6), Some(Action::Check(Reason::Event)));
        assert_eq!(w.due(T + 6), None);
    }
}
