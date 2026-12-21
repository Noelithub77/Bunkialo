//! `bunkialo update`, and the once-a-day background check every other command
//! starts. CI publishes each main build to the rolling `cli-latest` release with
//! a SHA-256 per binary, so "newer" simply means "a different hash".

use crate::common::{cache_dir, retrying, CliResult, UA};
use sha2::{Digest, Sha256};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, SystemTime};

const RELEASE: &str = "https://github.com/Noelithub77/Bunkialo/releases/download/cli-latest/";
const ASSET: &str = concat!("bunkialo-", env!("BUNKIALO_TARGET"), env!("BUNKIALO_EXE_SUFFIX"));
/// Only CI builds update themselves; a local build would be replaced by main.
const RELEASE_BUILD: bool = option_env!("BUNKIALO_RELEASE").is_some();
const CHECK_EVERY: Duration = Duration::from_secs(24 * 3600);
/// After a failed check (offline, behind the portal), wait this long before trying again.
const RETRY_EVERY: Duration = Duration::from_secs(3600);

fn fetch(client: &reqwest::blocking::Client, name: &str) -> CliResult<Vec<u8>> {
    let response = client
        .get(format!("{RELEASE}{name}"))
        .send()
        .map_err(|e| format!("Could not reach GitHub: {}", e.without_url()))?;
    if !response.status().is_success() {
        return Err(format!("GitHub returned HTTP {} for {name}", response.status()));
    }
    response.bytes().map(|b| b.to_vec()).map_err(|e| format!("Download of {name} failed: {e}"))
}

pub(crate) fn run(quiet: bool) -> CliResult<()> {
    let say = |text: &str| {
        if !quiet {
            println!("{text}");
        }
    };
    let client = reqwest::blocking::Client::builder()
        .user_agent(UA)
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(180))
        .build()
        .map_err(|e| e.to_string())?;
    let get = |name: &str| -> CliResult<Vec<u8>> {
        retrying(3, || fetch(&client, name))
    };
    let listed = String::from_utf8_lossy(&get(&format!("{ASSET}.sha256"))?).to_string();
    let latest = listed.split_whitespace().next().filter(|h| h.len() == 64).ok_or("The release checksum is malformed.")?;
    let exe = std::env::current_exe().map_err(|e| format!("Could not find this program: {e}"))?;
    let current = hex(&fs::read(&exe).map_err(|e| format!("Could not read {}: {e}", exe.display()))?);
    touch(&stamp("update-checked"));
    if current == latest {
        say("Bunkialo is up to date.");
        return Ok(());
    }
    say("Downloading the latest Bunkialo…");
    let binary = get(ASSET)?;
    if hex(&binary) != latest {
        return Err("The download did not match its checksum; nothing was changed.".into());
    }
    replace(&exe, &binary)?;
    restart_daemon();
    if quiet {
        // The next run in a terminal says so.
        touch(&stamp("update-done"));
    }
    say("Bunkialo is updated.");
    Ok(())
}

/// One line after a background update, shown in a terminal only so the desktop
/// plugin's runs do not use it up.
pub(crate) fn announce() {
    use std::io::IsTerminal;
    let done = stamp("update-done");
    if std::io::stderr().is_terminal() && fs::remove_file(&done).is_ok() {
        eprintln!("Bunkialo was updated to the latest build.");
    }
}

/// Starts a detached `bunkialo update --quiet` when a day has passed since the
/// last check, so the command the user asked for never waits on it.
pub(crate) fn in_background() {
    if !RELEASE_BUILD || std::env::var_os("BUNKIALO_NO_UPDATE").is_some() {
        return;
    }
    let (checked, tried) = (stamp("update-checked"), stamp("update-tried"));
    if !older_than(&checked, CHECK_EVERY) || !older_than(&tried, RETRY_EVERY) {
        return;
    }
    touch(&tried);
    let Ok(exe) = std::env::current_exe() else { return };
    let mut command = Command::new(exe);
    command.args(["update", "--quiet"]).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
    #[cfg(unix)]
    {
        // Its own process group, so closing the terminal does not stop it halfway.
        use std::os::unix::process::CommandExt;
        command.process_group(0);
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const DETACHED_PROCESS: u32 = 0x0000_0008;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(DETACHED_PROCESS | CREATE_NO_WINDOW);
    }
    let _ = command.spawn();
}

fn replace(exe: &Path, binary: &[u8]) -> CliResult<()> {
    // Staged beside the program so the final swap is a rename on the same disk.
    let staged = exe.with_extension("update");
    fs::write(&staged, binary).map_err(|e| format!("Could not write {}: {e}", staged.display()))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&staged, fs::Permissions::from_mode(0o755));
    }
    let result = self_replace::self_replace(&staged).map_err(|e| format!("Could not replace {}: {e}", exe.display()));
    let _ = fs::remove_file(&staged);
    result
}

/// The WiFix daemon keeps running the old program until it restarts.
fn restart_daemon() {
    #[cfg(target_os = "linux")]
    let _ = Command::new("systemctl")
        .args(["--user", "try-restart", "bunkialo-wifix.service"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status();
}

fn hex(bytes: &[u8]) -> String {
    Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect()
}

fn stamp(name: &str) -> PathBuf {
    cache_dir().join(name)
}

fn touch(path: &Path) {
    if let Some(dir) = path.parent() {
        let _ = fs::create_dir_all(dir);
    }
    let _ = fs::write(path, b"");
}

fn older_than(path: &Path, age: Duration) -> bool {
    fs::metadata(path)
        .and_then(|m| m.modified())
        .map(|at| SystemTime::now().duration_since(at).unwrap_or_default() > age)
        .unwrap_or(true)
}
