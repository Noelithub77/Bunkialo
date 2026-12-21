# One CLI for laptops: login, WiFix and the Omarchy plugin

## Goal

One setup: install the `bunkialo` CLI, sign in once in the default browser,
and on Omarchy let the CLI add the plugin. The CLI owns credentials, the
campus portal and the data; the plugin only shows what the CLI gives it.

## Decisions (2026-12-21)

- **[chosen]** Linux credentials live in `~/.config/bunkialo/credentials.json`
  (mode 600), not the keyring, so a locked or failing keyring never blocks
  Wi-Fi or the plugin. macOS and Windows keep their keychains.
- **[chosen]** `bunkialo2/omarchy-plugin` is the public plugin, with stock
  Omarchy parts. The CLI embeds it and `bunkialo setup` writes it out with a
  `.bunkialo-managed` marker, so the plugin always matches the CLI. A folder
  without the marker is left alone: Noel's dotfiles keep a noshell-styled fork
  (`Notch.ShibumiPanel`, `Notch.SymbolButton`) with the same CLI-backed service.
- **[chosen]** The CLI reads `src/data/timetable.ts` and `src/data/mess.ts`
  straight from the public repo (raw GitHub, ETag cache, last good copy kept)
  with a small parser for the literal subset those files use. A Rust test
  parses the checked-in files, so a data edit that breaks the parser fails CI.
- **[chosen]** Classes are picked once on the browser sign-in page: branch,
  semester, batch and elective sections, like the app.
- **[chosen]** Notifications stay, fetched by the CLI from the worker with the
  stored login.
- **[chosen]** Updates: `bunkialo update`, a small updater of our own. CI's
  rolling `cli-latest` release carries a SHA-256 per binary, so "newer" means
  "a different hash". Every command (except `update` and the daemon) starts a
  detached `bunkialo update --quiet` at most once a day (hourly after a failed
  try), and the next run in a terminal prints one line saying it updated.
  Only CI builds (`BUNKIALO_RELEASE=1`) update themselves. `self-replace`
  swaps the running binary (Windows needs its trick); `sha2` checks it.
- **[chosen]** The daemon keeps an event log, `~/.local/state/bunkialo/wifix.log`
  (JSON lines, one rotated copy at 512 KB, also in the journal);
  `bunkialo wifix log` shows a day's logins, keepalives, drops and time offline.
- The campus network resets about 1 in 6 connections to GitHub's file
  servers, so data and update downloads retry, and resolve GitHub through
  1.1.1.1 (system resolver as fallback) rather than the campus DNS.
- WiFix moves from the dotfiles' `noel-wifix` (Bash) into
  `bunkialo wifix daemon`, a systemd user service `bunkialo setup` installs.

## WiFix daemon (FortiGate)

See the dotfiles' `plan/wifi-switching/README.md` for how the portal works.
Behaviour carried over: `nmcli monitor` events, keepalive before the portal's
`countDownTime` ends, a close watch at the cutoff (countdown or 8 h) that logs
straight back in, a 2-minute poll that also re-enables NetworkManager's
connectivity check, 5 s to 2 min backoff, and a logout by hand pausing
auto-login until a login by hand or a link drop. Status for the shell:
`$XDG_RUNTIME_DIR/bunkialo/wifix.json`. Commands reach the daemon over
`$XDG_RUNTIME_DIR/bunkialo/wifix.sock`.

## Work

1. Credentials file store on Linux; migrate from the keyring once.
2. WiFix daemon: scheduler as a pure state machine with unit tests; portal
   keepalive and countdown parsing; status file and socket.
3. Data: fetch and parse the two `.ts` files; resolve the picked classes.
4. `bunkialo desktop`: timetable, mess menu and notifications as
   JSON for the plugin.
5. Sign-in page: class picker step.
6. Plugin: read the CLI; no credentials of its own. `bunkialo setup`
   writes it, the systemd unit and keybindings.
7. Installer offers the Omarchy step; README shows only install, then setup.
8. Dotfiles: delete `noel-wifix` and the tracked plugin copy; the network
   dropdown reads the CLI's WiFix status.

## Status

Steps 1 to 7 done in PR #39 (`single-cli`): `bunkialo setup` writes the
`bunkialo-wifix` user service and, on Omarchy, the plugin and shortcuts; the
installer offers it after login. `scripts/setup-omarchy.sh`, the root
`manifest.json` (the old `omarchy plugin add` path) and the plugin's own
WiFix engine and pairing are gone. Next: step 8 in the dotfiles.
