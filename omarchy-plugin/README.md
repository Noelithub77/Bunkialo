# Bunkialo Omarchy plugin

The Omarchy plugin provides a compact desktop panel for Bunkialo's timetable,
mess menu, notifications, and WiFix controls. It keeps the most useful campus
information visible without opening the full app.

![Bunkialo Omarchy plugin panel](../assets/omarchy-plugin-panel.png)

The panel shows the current and upcoming timetable entries, today's meals,
connection status, refresh controls, notifications, and settings. Its
dashboard can be opened with `SUPER+B` after the optional shortcut setup below.
Errors appear as a compact header button; click it to reveal the complete
message. Click again or press Escape to close the details.

## Install

Install and enable only the plugin with Omarchy's plugin CLI:

```bash
omarchy plugin add https://github.com/Noelithub77/bunkialo2.git --enable --yes
```

The plugin CLI does not modify Hyprland keybindings. To install the plugin,
add the Bunkialo shortcuts, reload Hyprland, and validate the configuration in
one command, run:

```bash
curl -fsSL https://raw.githubusercontent.com/Noelithub77/bunkialo2/main/scripts/setup-omarchy.sh | bash
```

The script is idempotent. It can also be run from a local clone:

```bash
git clone https://github.com/Noelithub77/bunkialo2.git
cd bunkialo2
./scripts/setup-omarchy.sh
```

## Pair a desktop

On Android or web, sign in to both portals on the same device. Open
**Settings → Pair desktop** and tap **Copy passwords**. Paste the result
only into the Bunkialo plugin on a trusted desktop.

This copies both portal logins as plain text. The plugin stores the two
entries in Secret Service and sends them to the production Bunkialo service
when refreshing the timetable or notifications. WiFix uses the first entry
locally. Select **Unpair** on the desktop to remove the saved copy. Change
both portal passwords if someone else obtained a copy.

WiFix works on any connected Ethernet or Wi-Fi link behind the campus portal, Ethernet first. Each check or action lists the connected devices with their IPv4 address and DNS metadata, and uses the first whose own DNS resolves the portal host `auth.iiitkottayam.ac.in`, which only campus DNS answers; the SSID does not matter. It prefers DHCP DNS, resolves the portal and probe hosts through those servers, and binds HTTP requests to that interface. DNS queries use the link's source address. With no such link, the portal shows as unavailable. Proxy environment variables and user curl configuration are bypassed for these requests.

Connectivity checks try Google, Microsoft, and Mozilla with short timeouts. Only the expected empty HTTP 204 or Microsoft's exact connectivity text confirms internet access. Campus portal redirects or login forms confirm a captive connection. Failed requests remain unknown; they do not become successful logout or proof of a captive portal.

If every direct probe is inconclusive, WiFix checks the current IPv4 route and
NetworkManager's connected tunnel devices. When that route uses a tunnel, it
retries the probes over HTTPS bound to that tunnel, using normal system DNS.
This handles VPN firewalls such as WARP's, which can block public requests
forced onto the physical interface. Confirmed tunnel access displays
`Internet connected · VPN` and allows Bunkialo refreshes. A direct captive
response takes priority. Tunnel access does not verify campus login/logout and
is not treated as direct campus connectivity. See
[Cloudflare's firewall explanation](https://developers.cloudflare.com/cloudflare-one/team-and-resources/devices/cloudflare-one-client/configure/route-traffic/client-architecture/#system-firewall).

Login fetches the official portal form, extracts its `magic` and `4Tredir` fields, validates the form destination, and sends credentials through curl's stdin. Logout calls only the portal logout URL. Both actions verify connectivity afterward and retry verification once, without repeating the credential POST. Checks and actions are serialized and have a watchdog that stops outstanding processes. Portal certificate handling retains the existing campus-only exception. System DNS, VPN settings, and Wi-Fi connections are not modified.

Run the isolated service regression tests without using personal credentials or the live desktop:

```sh
python3 tests/omarchy/test_wifix.py
```

These tests run the real Quickshell service offscreen with fixture commands for
fallback connectivity, unavailable checks, login, logout, and VPN routing. They
also isolate notification commands. On Omarchy, run them in an invisible box:

```sh
omabox up bunkialo-wifix-tests --no-shell --net isolated
omabox run -b bunkialo-wifix-tests -- python3 "$PWD/tests/omarchy/test_wifix.py"
omabox down bunkialo-wifix-tests
```

Run `python3 tests/omarchy/test_panel.py` for the error button's isolated
interaction and rendering check. It creates and tears down its own OmaBox.

Run the real local round-trip test while connected to campus WiFi:

```bash
pnpm run test:wifix:atomic
```

It logs each request's exit code, HTTP status, gateway, response size, and
sanitized curl error, then verifies WiFi connectivity and that Tailscale's
interface state did not change.

## Keybindings

The normal Omarchy plugin installer does not change Hyprland configuration.
If you do not use `scripts/setup-omarchy.sh`, add these to
`~/.config/hypr/bindings.lua`:

```lua
o.bind("SUPER + B", "Bunkialo", "omarchy-shell shell toggle noel.bunkialo")
hl.unbind("SUPER + SHIFT + B")
o.bind("SUPER + SHIFT + B", "WiFix", "sh -c 'quickshell ipc -p /usr/share/omarchy/shell -n call noel.bunkialo showWifix; omarchy-shell shell toggle noel.bunkialo'")
```
