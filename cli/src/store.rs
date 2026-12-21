//! Saved logins. On Linux they live in `~/.config/bunkialo/credentials.json`
//! (mode 600) so a locked or broken keyring never blocks Wi-Fi or the desktop
//! plugin; macOS and Windows keep the OS keychain.

use crate::common::CliResult;

pub(crate) const ACCOUNTS: [&str; 4] = [
    "lms.username",
    "lms.password",
    "attendance.email",
    "attendance.password",
];

#[cfg(target_os = "linux")]
mod backend {
    use super::ACCOUNTS;
    use crate::common::CliResult;
    use std::collections::BTreeMap;
    use std::fs;
    use std::io::Write;
    use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};
    use std::path::PathBuf;
    use std::process::Command;

    pub(crate) const NAME: &str = "credentials file";

    pub(crate) fn path() -> PathBuf {
        crate::common::config_dir().join("credentials.json")
    }

    fn read() -> BTreeMap<String, String> {
        fs::read(path())
            .ok()
            .and_then(|bytes| serde_json::from_slice(&bytes).ok())
            .unwrap_or_default()
    }

    pub(crate) fn get(account: &str) -> Option<String> {
        let mut values = read();
        if values.is_empty() {
            values = migrate_from_keyring();
        }
        values.remove(account).filter(|value| !value.is_empty())
    }

    pub(crate) fn set_all(entries: &[(&str, &str)]) -> CliResult<()> {
        let mut values = read();
        for (account, value) in entries {
            values.insert((*account).to_string(), (*value).to_string());
        }
        write(&values)
    }

    fn write(values: &BTreeMap<String, String>) -> CliResult<()> {
        let target = path();
        let dir = target.parent().ok_or("Invalid config folder.")?;
        fs::create_dir_all(dir).map_err(|e| format!("Could not create {}: {e}", dir.display()))?;
        let _ = fs::set_permissions(dir, fs::Permissions::from_mode(0o700));
        let staged = target.with_extension("json.tmp");
        let mut file = fs::OpenOptions::new()
            .write(true)
            .create(true)
            .truncate(true)
            .mode(0o600)
            .open(&staged)
            .map_err(|e| format!("Could not write {}: {e}", staged.display()))?;
        let body = serde_json::to_vec_pretty(values).map_err(|e| e.to_string())?;
        file.write_all(&body)
            .and_then(|_| file.sync_all())
            .map_err(|e| format!("Could not write {}: {e}", staged.display()))?;
        fs::rename(&staged, &target)
            .map_err(|e| format!("Could not save {}: {e}", target.display()))
    }

    // Older releases kept logins in Secret Service; carry them over once.
    fn migrate_from_keyring() -> BTreeMap<String, String> {
        let mut values = BTreeMap::new();
        for service in ["bunkialo-cli", "codex-acads-iiitk"] {
            for account in ACCOUNTS {
                if values.contains_key(account) {
                    continue;
                }
                let found = Command::new("secret-tool")
                    .args(["lookup", "service", service, "account", account])
                    .stderr(std::process::Stdio::null())
                    .output()
                    .ok()
                    .filter(|out| out.status.success())
                    .and_then(|out| String::from_utf8(out.stdout).ok())
                    .map(|value| value.trim_end_matches('\n').to_string())
                    .filter(|value| !value.is_empty());
                if let Some(value) = found {
                    values.insert(account.to_string(), value);
                }
            }
        }
        // The Omarchy plugin's own entry: a JSON object, LMS first, then attendance.
        if values.len() < ACCOUNTS.len() {
            let plugin = Command::new("secret-tool")
                .args(["lookup", "service", "bunkialo-omarchy", "account", "desktop"])
                .stderr(std::process::Stdio::null())
                .output()
                .ok()
                .filter(|out| out.status.success())
                .and_then(|out| plugin_pairs(&out.stdout));
            if let Some(pairs) = plugin {
                for (account, value) in ACCOUNTS.iter().zip(pairs) {
                    values.insert((*account).to_string(), value);
                }
            }
        }
        if values.len() == ACCOUNTS.len() && write(&values).is_ok() {
            eprintln!("Moved saved logins from the keyring to {}.", path().display());
        }
        values
    }

    // `{"<lms user>":"<lms password>","<email>":"<attendance password>"}`; the
    // attendance login is the email.
    fn plugin_pairs(raw: &[u8]) -> Option<[String; 4]> {
        let map: serde_json::Map<String, serde_json::Value> =
            serde_json::from_slice(raw).ok()?;
        if map.len() != 2 {
            return None;
        }
        let (email, attendance) = map.iter().find(|(key, _)| key.contains('@'))?;
        let (user, pass) = map.iter().find(|(key, _)| !key.contains('@'))?;
        Some([user.clone(), pass.as_str()?.into(), email.clone(), attendance.as_str()?.into()])
    }
}

#[cfg(not(target_os = "linux"))]
mod backend {
    use crate::common::CliResult;

    pub(crate) const NAME: &str = "OS keyring";
    const SERVICE: &str = "bunkialo-cli";
    const LEGACY_SERVICE: &str = "codex-acads-iiitk";

    fn entry(service: &str, account: &str) -> CliResult<keyring::Entry> {
        keyring::Entry::new(service, account).map_err(|_| "OS keyring is unavailable.".to_string())
    }

    pub(crate) fn get(account: &str) -> Option<String> {
        [SERVICE, LEGACY_SERVICE].iter().find_map(|service| {
            entry(service, account).ok()?.get_password().ok().filter(|v| !v.is_empty())
        })
    }

    pub(crate) fn set_all(entries: &[(&str, &str)]) -> CliResult<()> {
        for (account, value) in entries {
            entry(SERVICE, account)?.set_password(value).map_err(|_| {
                "The OS keyring refused the save; credentials were not written to a plaintext file."
                    .to_string()
            })?;
        }
        Ok(())
    }
}

pub(crate) use backend::NAME;

pub(crate) fn get(account: &str) -> Option<String> {
    backend::get(account)
}

pub(crate) fn set_all(entries: &[(&str, &str)]) -> CliResult<()> {
    backend::set_all(entries)
}

#[cfg(target_os = "linux")]
pub(crate) fn location() -> String {
    backend::path().display().to_string()
}

#[cfg(not(target_os = "linux"))]
pub(crate) fn location() -> String {
    "the bunkialo-cli service".into()
}
