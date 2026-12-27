use super::network::{self, Network};
use super::{dns, PORTAL_HOST};
use crate::common::{sel, CliResult, UA};
use reqwest::blocking::{Client, ClientBuilder, Response};
use reqwest::redirect::Policy;
use scraper::Html;
use std::io::Read;
use std::net::{IpAddr, SocketAddr};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::sync::Arc;
use std::thread;
use std::time::{Duration, Instant};
use url::Url;

#[derive(Clone, Copy, Debug, PartialEq)]
pub(super) enum Connectivity {
    Online,
    Captive,
    Unavailable,
}

struct Endpoint {
    url: &'static str,
    status: u16,
    body: &'static str,
}
const ENDPOINTS: [Endpoint; 3] = [
    Endpoint {
        url: "http://connectivitycheck.gstatic.com/generate_204",
        status: 204,
        body: "",
    },
    Endpoint {
        url: "http://www.msftconnecttest.com/connecttest.txt",
        status: 200,
        body: "Microsoft Connect Test",
    },
    Endpoint {
        url: "http://firefox-portal-detection.com/generate_204",
        status: 204,
        body: "",
    },
];

pub(super) fn builder(network: &Network) -> ClientBuilder {
    let builder = Client::builder()
        .no_proxy()
        .local_address(IpAddr::V4(network.address))
        .redirect(Policy::none())
        .connect_timeout(Duration::from_secs(3))
        .user_agent(UA);
    #[cfg(any(target_os = "linux", target_os = "macos"))]
    let builder = builder.interface(&network.interface);
    builder
}

pub(super) fn read_body(response: Response) -> CliResult<String> {
    let mut bytes = Vec::new();
    response
        .take(262145)
        .read_to_end(&mut bytes)
        .map_err(|error| format!("Could not read network response: {error}"))?;
    if bytes.len() > 262144 {
        return Err("Network response exceeded the size limit.".into());
    }
    String::from_utf8(bytes).map_err(|_| "Network response was not UTF-8.".into())
}

/// How long a working tunnel waits for a direct answer to contradict it. A
/// portal intercepts from the campus gateway, well within this.
const GRACE: Duration = Duration::from_secs(1);
/// A tunnel reconnects after every change of access point, so it gets this
/// long to carry a request.
const TUNNEL_WINDOW: Duration = Duration::from_secs(12);

pub(super) fn probe(network: &Network) -> Connectivity {
    if network::behind_tunnel() {
        return probe_with_tunnel(network.clone());
    }
    let mut captive = false;
    for answer in direct(network, &AtomicBool::new(false)) {
        match answer {
            Connectivity::Online => return Connectivity::Online,
            Connectivity::Captive => captive = true,
            Connectivity::Unavailable => {}
        }
    }
    if captive {
        Connectivity::Captive
    } else if https_answers(&AtomicBool::new(false), Duration::ZERO) {
        Connectivity::Online
    } else {
        Connectivity::Unavailable
    }
}

/// The plain HTTP checks over the campus link itself, one at a time.
fn direct<'a>(network: &'a Network, stop: &'a AtomicBool) -> impl Iterator<Item = Connectivity> + 'a {
    let deadline = Instant::now() + Duration::from_secs(15);
    ENDPOINTS
        .iter()
        .take_while(move |_| Instant::now() < deadline && !stop.load(Ordering::Relaxed))
        .map(move |endpoint| {
            let result = probe_endpoint(network, endpoint, deadline);
            if !stop.load(Ordering::Relaxed) {
                match &result {
                    Ok(Connectivity::Unavailable) => {
                        eprintln!("Connectivity check {} returned an unexpected response.", endpoint.url)
                    }
                    Err(error) => eprintln!("Connectivity check {}: {error}", endpoint.url),
                    _ => {}
                }
            }
            result.unwrap_or(Connectivity::Unavailable)
        })
}

enum Signal {
    Direct(Connectivity),
    DirectDone,
    Tunnel(bool),
}

/// A VPN such as WARP drops requests forced onto the Wi-Fi interface, so the
/// direct checks only time out. Ask through the tunnel at the same time.
fn probe_with_tunnel(network: Network) -> Connectivity {
    let (tx, rx) = mpsc::channel();
    let stop = Arc::new(AtomicBool::new(false));
    let (direct_tx, direct_stop) = (tx.clone(), stop.clone());
    thread::spawn(move || {
        for answer in direct(&network, &direct_stop) {
            if direct_tx.send(Signal::Direct(answer)).is_err() {
                return;
            }
        }
        let _ = direct_tx.send(Signal::DirectDone);
    });
    let tunnel_stop = stop.clone();
    thread::spawn(move || {
        let _ = tx.send(Signal::Tunnel(https_answers(&tunnel_stop, TUNNEL_WINDOW)));
    });
    let result = settle(&rx, GRACE);
    stop.store(true, Ordering::Relaxed);
    result
}

/// Combines the two: a direct answer that arrives within `grace` wins over the
/// tunnel, and a working tunnel ends the wait for silent direct checks.
fn settle(signals: &Receiver<Signal>, grace: Duration) -> Connectivity {
    let (mut captive, mut direct_done) = (false, false);
    let mut tunnel = None;
    let mut give_up: Option<Instant> = None;
    loop {
        let signal = match give_up.filter(|_| !captive) {
            Some(at) => signals.recv_timeout(at.saturating_duration_since(Instant::now())),
            None => signals.recv().map_err(|_| RecvTimeoutError::Disconnected),
        };
        match signal {
            Ok(Signal::Direct(Connectivity::Online)) => return Connectivity::Online,
            Ok(Signal::Direct(Connectivity::Captive)) => captive = true,
            Ok(Signal::Direct(Connectivity::Unavailable)) => {}
            Ok(Signal::DirectDone) => direct_done = true,
            Ok(Signal::Tunnel(up)) => {
                tunnel = Some(up);
                give_up = up.then(|| Instant::now() + grace);
            }
            Err(RecvTimeoutError::Timeout) => return Connectivity::Online,
            Err(RecvTimeoutError::Disconnected) => direct_done = true,
        }
        if direct_done && captive {
            return Connectivity::Captive;
        }
        match tunnel {
            Some(true) if direct_done => return Connectivity::Online,
            Some(false) if direct_done => return Connectivity::Unavailable,
            _ if signal.is_err() => return Connectivity::Unavailable,
            _ => {}
        }
    }
}

/// HTTPS over the normal route: a portal cannot answer for Google or
/// Cloudflare over TLS, and a tunnel only carries traffic once the portal has
/// let this laptop out. Tries each endpoint once, then again within `window`.
fn https_answers(stop: &AtomicBool, window: Duration) -> bool {
    const HTTPS: [&str; 2] = ["https://cp.cloudflare.com/generate_204", "https://www.gstatic.com/generate_204"];
    let Ok(client) = Client::builder()
        .no_proxy()
        .redirect(Policy::none())
        .connect_timeout(Duration::from_secs(3))
        .timeout(Duration::from_secs(4))
        .user_agent(UA)
        .build()
    else {
        return false;
    };
    let deadline = Instant::now() + window;
    loop {
        for url in HTTPS {
            if stop.load(Ordering::Relaxed) {
                return false;
            }
            if client.get(url).send().is_ok_and(|r| r.status().as_u16() == 204) {
                return true;
            }
        }
        if Instant::now() >= deadline {
            return false;
        }
        thread::sleep(Duration::from_millis(300));
    }
}

fn probe_endpoint(
    network: &Network,
    endpoint: &Endpoint,
    deadline: Instant,
) -> CliResult<Connectivity> {
    let url = Url::parse(endpoint.url).map_err(|_| "Invalid connectivity endpoint.")?;
    let host = url.host_str().ok_or("Connectivity endpoint has no host.")?;
    let address = dns::resolve(network, host, deadline).map_err(dns::Failure::message)?;
    network.ensure_route(address)?;
    let timeout = deadline
        .saturating_duration_since(Instant::now())
        .min(Duration::from_secs(4));
    if timeout.is_zero() {
        return Err("Connectivity check deadline reached.".into());
    }
    let client = builder(network)
        .resolve(host, SocketAddr::from((address, 80)))
        .timeout(timeout)
        .build()
        .map_err(|error| format!("Could not create the network HTTP client: {error}"))?;
    let response = client.get(endpoint.url).send().map_err(request_error)?;
    let status = response.status().as_u16();
    let location = response
        .headers()
        .get(reqwest::header::LOCATION)
        .and_then(|value| value.to_str().ok())
        .map(str::to_owned);
    let body = read_body(response)?;
    Ok(classify(
        status,
        location.as_deref(),
        &body,
        endpoint.status,
        endpoint.body,
    ))
}

pub(super) fn request_error(error: reqwest::Error) -> String {
    use std::error::Error;
    let error = error.without_url();
    let mut message = error.to_string();
    let mut source = error.source();
    for _ in 0..5 {
        let Some(cause) = source else {
            break;
        };
        let detail = cause.to_string();
        if !message.ends_with(&detail) {
            message.push_str(&format!(": {detail}"));
        }
        source = cause.source();
    }
    message
}

pub(super) fn classify(
    status: u16,
    location: Option<&str>,
    body: &str,
    expected_status: u16,
    expected_body: &str,
) -> Connectivity {
    if status == expected_status && body.trim() == expected_body {
        return Connectivity::Online;
    }
    // FortiGate intercepts with a redirect or with a 200 page whose script
    // sends the browser to its `fgtauth` page.
    let redirected = location
        .map(str::to_owned)
        .or_else(|| (status == 200).then(|| super::page_redirect(body)).flatten())
        .and_then(|value| Url::parse(&value).ok())
        .is_some_and(|url| url.host_str() == Some(PORTAL_HOST));
    let portal_form = Html::parse_document(body)
        .select(&sel("input[name=magic]"))
        .next()
        .is_some();
    if (300..400).contains(&status) && redirected || status == 200 && (portal_form || redirected) {
        Connectivity::Captive
    } else {
        Connectivity::Unavailable
    }
}

pub(super) fn verify(network: &Network, expected: Connectivity) -> CliResult<()> {
    for attempt in 0..2 {
        if attempt > 0 {
            std::thread::sleep(Duration::from_secs(1));
        }
        if probe(network) == expected {
            return Ok(());
        }
    }
    Err(if expected == Connectivity::Online {
        "The portal request completed, but internet access was not verified. Check campus connectivity and VPN routing; the login was not repeated."
    } else {
        "The logout request completed, but a return to the campus login portal was not verified. Check bunkialo wifix status."
    }.into())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Plays `(delay in ms, signal)` pairs and returns the verdict and how long it took.
    fn play(signals: Vec<(u64, Signal)>) -> (Connectivity, Duration) {
        let (tx, rx) = mpsc::channel();
        let started = Instant::now();
        thread::spawn(move || {
            for (delay, signal) in signals {
                thread::sleep(Duration::from_millis(delay));
                if tx.send(signal).is_err() {
                    return;
                }
            }
        });
        (settle(&rx, Duration::from_millis(100)), started.elapsed())
    }

    #[test]
    fn a_working_tunnel_does_not_wait_for_blocked_direct_checks() {
        let (verdict, took) = play(vec![(10, Signal::Tunnel(true)), (3000, Signal::DirectDone)]);
        assert_eq!(verdict, Connectivity::Online);
        assert!(took < Duration::from_millis(1500), "{took:?}");
    }

    #[test]
    fn a_captive_portal_wins_over_a_tunnel_that_still_answers() {
        // The captive answer lands inside the grace; the rest of the checks outlast it.
        let (verdict, _) = play(vec![
            (0, Signal::Tunnel(true)),
            (20, Signal::Direct(Connectivity::Captive)),
            (300, Signal::Direct(Connectivity::Unavailable)),
            (0, Signal::DirectDone),
        ]);
        assert_eq!(verdict, Connectivity::Captive);
    }

    #[test]
    fn a_tunnel_still_reconnecting_gets_its_full_window() {
        let (verdict, _) = play(vec![(0, Signal::DirectDone), (300, Signal::Tunnel(true))]);
        assert_eq!(verdict, Connectivity::Online);
        let (verdict, _) = play(vec![(0, Signal::DirectDone), (50, Signal::Tunnel(false))]);
        assert_eq!(verdict, Connectivity::Unavailable);
    }

    #[test]
    fn endpoint_contracts_and_captive_responses() {
        assert_eq!(classify(204, None, "", 204, ""), Connectivity::Online);
        assert_eq!(
            classify(
                200,
                None,
                "Microsoft Connect Test",
                200,
                "Microsoft Connect Test"
            ),
            Connectivity::Online
        );
        assert_eq!(
            classify(200, None, "ordinary page", 200, "Microsoft Connect Test"),
            Connectivity::Unavailable
        );
        assert_eq!(
            classify(
                302,
                Some("https://auth.iiitkottayam.ac.in:1442/login"),
                "",
                204,
                ""
            ),
            Connectivity::Captive
        );
        assert_eq!(
            classify(302, Some("https://other.example"), "", 204, ""),
            Connectivity::Unavailable
        );
        assert_eq!(
            classify(200, None, "<input name=magic value=abc>", 204, ""),
            Connectivity::Captive
        );
        assert_eq!(classify(500, None, "", 204, ""), Connectivity::Unavailable);
        assert_eq!(
            classify(200, None, r#"<script>window.location="https://auth.iiitkottayam.ac.in:1000/fgtauth?07";</script>"#, 204, ""),
            Connectivity::Captive
        );
        assert_eq!(
            classify(200, None, r#"<script>window.location="https://other.example/";</script>"#, 204, ""),
            Connectivity::Unavailable
        );
    }
}
