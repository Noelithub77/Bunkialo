//! HTTP client for downloads from GitHub (data files and updates). Names go
//! through Cloudflare's 1.1.1.1 rather than the network's resolver, falling
//! back to the system resolver when 1.1.1.1 is unreachable (behind the portal).

use crate::common::{CliResult, UA};
use reqwest::dns::{Addrs, Name, Resolve, Resolving};
use std::net::{IpAddr, Ipv4Addr, SocketAddr, ToSocketAddrs};
use std::sync::Arc;
use std::time::Duration;

const SERVERS: [Ipv4Addr; 2] = [Ipv4Addr::new(1, 1, 1, 1), Ipv4Addr::new(1, 0, 0, 1)];

pub(crate) fn client(timeout: Duration) -> CliResult<reqwest::blocking::Client> {
    reqwest::blocking::Client::builder()
        .user_agent(UA)
        .connect_timeout(Duration::from_secs(10))
        .timeout(timeout)
        .dns_resolver(Arc::new(Cloudflare))
        .build()
        .map_err(|e| e.to_string())
}

struct Cloudflare;

impl Resolve for Cloudflare {
    fn resolve(&self, name: Name) -> Resolving {
        let host = name.as_str().to_string();
        // A short blocking lookup is fine: the CLI makes one request at a time.
        Box::pin(async move {
            for server in SERVERS {
                let found = crate::wifix::dns::query(
                    Ipv4Addr::UNSPECIFIED,
                    SocketAddr::from((server, 53)),
                    None,
                    &host,
                    Duration::from_secs(2),
                );
                if let Ok(address) = found {
                    let addrs: Addrs = Box::new(std::iter::once(SocketAddr::new(IpAddr::V4(address), 0)));
                    return Ok(addrs);
                }
            }
            let system: Vec<SocketAddr> = (host.as_str(), 0).to_socket_addrs()?.collect();
            let addrs: Addrs = Box::new(system.into_iter());
            Ok(addrs)
        })
    }
}
