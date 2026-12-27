use super::network::Network;
#[cfg(test)]
use super::PORTAL_HOST;
use crate::common::CliResult;
use hickory_proto::op::{Message, MessageType, OpCode, Query, ResponseCode};
use hickory_proto::rr::{Name, RData, RecordType};
use std::io::ErrorKind;
use std::net::{Ipv4Addr, SocketAddr, UdpSocket};
use std::time::{Duration, Instant};

/// Resend an unanswered query this often: one lost packet on busy Wi-Fi must
/// not look like a server that has nothing to say.
const RESEND: Duration = Duration::from_millis(500);

/// Why a name did not resolve. Campus links list a server that does not know
/// the portal next to one that does, so a "no" only counts when every server
/// answered.
#[derive(Debug)]
pub(crate) enum Failure {
    /// The servers answered: this network does not know the name.
    Unknown(String),
    /// A server stayed silent or failed, so nothing is known.
    Silent(String),
}

impl Failure {
    pub fn message(self) -> String {
        match self {
            Failure::Unknown(message) | Failure::Silent(message) => message,
        }
    }
}

pub(super) fn resolve(network: &Network, host: &str, deadline: Instant) -> Result<Ipv4Addr, Failure> {
    resolve_with(network, host, deadline, 53)
}

fn resolve_with(network: &Network, host: &str, deadline: Instant, port: u16) -> Result<Ipv4Addr, Failure> {
    let mut failures = Vec::new();
    let mut silent = false;
    for server in network.dns.iter().take(3) {
        if let Err(error) = network.ensure_route(*server) {
            failures.push(error);
            silent = true;
            continue;
        }
        let timeout = deadline
            .saturating_duration_since(Instant::now())
            .min(Duration::from_secs(2));
        if timeout.is_zero() {
            silent = true;
            break;
        }
        match query(
            network.address,
            SocketAddr::from((*server, port)),
            Some(&network.interface),
            host,
            timeout,
        ) {
            Ok(address) => return Ok(address),
            Err(error) => {
                silent |= matches!(error, Failure::Silent(_));
                failures.push(format!("{server}: {}", error.message()));
            }
        }
    }
    let message = format!("Network DNS could not resolve {host}: {}", failures.join("; "));
    Err(if silent { Failure::Silent(message) } else { Failure::Unknown(message) })
}

pub(crate) fn query(
    local: Ipv4Addr,
    server: SocketAddr,
    interface: Option<&str>,
    host: &str,
    timeout: Duration,
) -> Result<Ipv4Addr, Failure> {
    let (request, response) = exchange(local, server, interface, host, timeout).map_err(Failure::Silent)?;
    address_from_response(&request, &response)
}

fn exchange(
    local: Ipv4Addr,
    server: SocketAddr,
    interface: Option<&str>,
    host: &str,
    timeout: Duration,
) -> CliResult<(Message, Message)> {
    let deadline = Instant::now() + timeout;
    let socket = socket2::Socket::new(
        socket2::Domain::IPV4,
        socket2::Type::DGRAM,
        Some(socket2::Protocol::UDP),
    )
    .map_err(|error| format!("Could not create the DNS socket: {error}"))?;
    if let Some(interface) = interface {
        bind_interface(&socket, interface)?;
    }
    socket
        .bind(&SocketAddr::from((local, 0)).into())
        .map_err(|error| format!("Could not bind the DNS address: {error}"))?;
    let socket: UdpSocket = socket.into();
    socket
        .set_write_timeout(Some(timeout))
        .map_err(|_| "Could not set DNS timeout.")?;
    socket
        .connect(server)
        .map_err(|_| "Could not reach campus DNS server.")?;
    let mut request = Message::new(rand::random(), MessageType::Query, OpCode::Query);
    request.metadata.recursion_desired = true;
    request.add_query(Query::query(
        Name::from_ascii(format!("{host}.")).map_err(|_| "Invalid portal DNS name.")?,
        RecordType::A,
    ));
    let bytes = request
        .to_vec()
        .map_err(|_| "Could not encode DNS query.")?;
    let mut buffer = [0; 4096];
    loop {
        let left = deadline.saturating_duration_since(Instant::now());
        if left.is_zero() {
            return Err("Campus DNS query timed out.".into());
        }
        socket
            .send(&bytes)
            .map_err(|_| "Campus DNS query failed.")?;
        socket
            .set_read_timeout(Some(left.min(RESEND)))
            .map_err(|_| "Could not set DNS timeout.")?;
        match socket.recv(&mut buffer) {
            Ok(size) => {
                let response = Message::from_vec(&buffer[..size])
                    .map_err(|_| "Campus DNS returned a malformed response.")?;
                return Ok((request, response));
            }
            Err(error) if matches!(error.kind(), ErrorKind::WouldBlock | ErrorKind::TimedOut) => {}
            Err(_) => return Err("Campus DNS query failed.".into()),
        }
    }
}

fn bind_interface(socket: &socket2::Socket, interface: &str) -> CliResult<()> {
    #[cfg(target_os = "linux")]
    socket
        .bind_device(Some(interface.as_bytes()))
        .map_err(|error| format!("Could not bind DNS to interface {interface}: {error}"))?;
    #[cfg(target_os = "macos")]
    {
        let name =
            std::ffi::CString::new(interface).map_err(|_| "Invalid network interface name.")?;
        // The OS reads this NUL-terminated name only for the duration of the call.
        let index = unsafe { libc::if_nametoindex(name.as_ptr()) };
        let index = std::num::NonZeroU32::new(index).ok_or("The network interface no longer exists.")?;
        socket
            .bind_device_by_index_v4(Some(index))
            .map_err(|error| {
                format!("Could not bind DNS to interface {interface}: {error}")
            })?;
    }
    #[cfg(target_os = "windows")]
    let _ = (socket, interface); // The source address and route guard select the adapter.
    Ok(())
}

fn address_from_response(request: &Message, response: &Message) -> Result<Ipv4Addr, Failure> {
    if response.metadata.id != request.metadata.id
        || response.metadata.message_type != MessageType::Response
        || response.metadata.op_code != OpCode::Query
        || !matches!(response.metadata.response_code, ResponseCode::NoError | ResponseCode::NXDomain)
        || response.metadata.truncation
        || response.queries != request.queries
    {
        return Err(Failure::Silent("Campus DNS returned an unexpected or incomplete response.".into()));
    }
    let mut name = request.queries[0].name().clone();
    // Follow only the queried name's CNAME chain; ignore unrelated answer records.
    for _ in 0..8 {
        for record in &response.answers {
            if record.name == name {
                if let RData::A(address) = record.data {
                    if !address.0.is_unspecified()
                        && !address.0.is_loopback()
                        && !address.0.is_multicast()
                    {
                        return Ok(address.0);
                    }
                }
            }
        }
        let alias = response.answers.iter().find_map(|record| {
            if record.name == name {
                if let RData::CNAME(alias) = &record.data {
                    return Some(alias.0.clone());
                }
            }
            None
        });
        let Some(alias) = alias else {
            break;
        };
        name = alias;
    }
    Err(Failure::Unknown("Campus DNS returned no usable portal IPv4 address.".into()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use hickory_proto::rr::{rdata::A, Record};
    #[test]
    fn queries_wifi_dns_and_validates_transaction() {
        let server = UdpSocket::bind((Ipv4Addr::LOCALHOST, 0)).unwrap();
        server
            .set_read_timeout(Some(Duration::from_secs(3)))
            .unwrap();
        let address = server.local_addr().unwrap();
        let worker = std::thread::spawn(move || {
            let mut buffer = [0; 4096];
            let (size, peer) = server.recv_from(&mut buffer).unwrap();
            let request = Message::from_vec(&buffer[..size]).unwrap();
            let mut response = Message::response(request.metadata.id, OpCode::Query);
            response.queries = request.queries;
            response.add_answer(Record::from_rdata(
                Name::from_ascii(format!("{PORTAL_HOST}.")).unwrap(),
                60,
                RData::A(A(Ipv4Addr::new(10, 2, 0, 1))),
            ));
            server.send_to(&response.to_vec().unwrap(), peer).unwrap();
        });
        assert_eq!(
            query(
                Ipv4Addr::LOCALHOST,
                address,
                None,
                PORTAL_HOST,
                Duration::from_secs(2)
            )
            .unwrap(),
            Ipv4Addr::new(10, 2, 0, 1)
        );
        worker.join().unwrap();
    }
    #[test]
    fn rejects_wrong_id_and_unrelated_answers() {
        let mut request = Message::new(42, MessageType::Query, OpCode::Query);
        request.add_query(Query::query(
            Name::from_ascii(format!("{PORTAL_HOST}.")).unwrap(),
            RecordType::A,
        ));
        let mut response = Message::response(43, OpCode::Query);
        response.queries = request.queries.clone();
        response.add_answer(Record::from_rdata(
            Name::from_ascii("other.example").unwrap(),
            60,
            RData::A(A(Ipv4Addr::new(10, 2, 0, 1))),
        ));
        assert!(address_from_response(&request, &response).is_err());
        response.metadata.id = 42;
        assert!(address_from_response(&request, &response).is_err());
    }

    /// A DNS server on `ip` that ignores the first `lost` queries, then answers
    /// with the portal's address, or NXDOMAIN when it has none.
    fn server(ip: Ipv4Addr, port: u16, lost: usize, answer: Option<Ipv4Addr>) -> u16 {
        let socket = UdpSocket::bind((ip, port)).unwrap();
        let port = socket.local_addr().unwrap().port();
        socket.set_read_timeout(Some(Duration::from_secs(5))).unwrap();
        std::thread::spawn(move || {
            let mut buffer = [0; 4096];
            for turn in 0.. {
                let Ok((size, peer)) = socket.recv_from(&mut buffer) else { return };
                if turn < lost {
                    continue;
                }
                let request = Message::from_vec(&buffer[..size]).unwrap();
                let mut response = Message::response(request.metadata.id, OpCode::Query);
                let name = request.queries[0].name().clone();
                response.queries = request.queries;
                match answer {
                    Some(address) => {
                        response.add_answer(Record::from_rdata(name, 60, RData::A(A(address))));
                    }
                    None => response.metadata.response_code = ResponseCode::NXDomain,
                }
                let _ = socket.send_to(&response.to_vec().unwrap(), peer);
            }
        });
        port
    }

    #[test]
    fn a_lost_packet_is_sent_again() {
        let portal = Ipv4Addr::new(10, 2, 0, 1);
        let port = server(Ipv4Addr::LOCALHOST, 0, 1, Some(portal));
        let found = query(
            Ipv4Addr::LOCALHOST,
            SocketAddr::from((Ipv4Addr::LOCALHOST, port)),
            None,
            PORTAL_HOST,
            Duration::from_secs(2),
        );
        assert_eq!(found.unwrap(), portal);
    }

    // Linux answers on all of 127.0.0.0/8 and lets any user bind to `lo`.
    #[cfg(target_os = "linux")]
    #[test]
    fn one_server_saying_no_does_not_settle_it_while_another_is_silent() {
        let (first, second) = (Ipv4Addr::new(127, 0, 0, 2), Ipv4Addr::new(127, 0, 0, 3));
        let network = Network {
            interface: "lo".into(),
            name: "Campus".into(),
            link: super::super::network::Link::Wifi,
            address: Ipv4Addr::LOCALHOST,
            dns: vec![first, second],
        };
        let look = |port| resolve_with(&network, PORTAL_HOST, Instant::now() + Duration::from_secs(4), port);

        let port = server(first, 0, usize::MAX, None);
        server(second, port, 0, None);
        assert!(matches!(look(port), Err(Failure::Silent(_))));

        let port = server(first, 0, 0, None);
        server(second, port, 0, None);
        assert!(matches!(look(port), Err(Failure::Unknown(_))));
    }
}
