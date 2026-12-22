//! `bunkialo setup`: the one step after `bunkialo login` on a laptop. On Linux
//! it starts the WiFix daemon as a systemd user service; on Omarchy it also
//! writes the Bunkialo plugin built into this binary and its keybindings.

use crate::common::CliResult;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

const PLUGIN_ID: &str = "noel.bunkialo";
const UNIT: &str = "bunkialo-wifix.service";
/// Marks a plugin folder this command wrote, so it never replaces one you made.
const MARKER: &str = ".bunkialo-managed";

/// The plugin, embedded so it always matches this CLI.
const PLUGIN: [(&str, &str); 10] = [
    ("manifest.json", include_str!("../../omarchy-plugin/manifest.json")),
    ("qmldir", include_str!("../../omarchy-plugin/qmldir")),
    ("Service.qml", include_str!("../../omarchy-plugin/Service.qml")),
    ("ServiceBridge.qml", include_str!("../../omarchy-plugin/ServiceBridge.qml")),
    ("BarWidget.qml", include_str!("../../omarchy-plugin/BarWidget.qml")),
    ("BunkialoPanel.qml", include_str!("../../omarchy-plugin/BunkialoPanel.qml")),
    ("NotificationCard.qml", include_str!("../../omarchy-plugin/NotificationCard.qml")),
    ("BunkialoApi.js", include_str!("../../omarchy-plugin/BunkialoApi.js")),
    ("BunkialoCache.js", include_str!("../../omarchy-plugin/BunkialoCache.js")),
    ("Cli.js", include_str!("../../omarchy-plugin/Cli.js")),
];

pub(crate) fn run() -> CliResult<()> {
    if !cfg!(target_os = "linux") {
        println!("Nothing to set up here: WiFix runs when you call `bunkialo wifix`.");
        return Ok(());
    }
    if crate::store::get("lms.username").is_none() {
        println!("Run `bunkialo login` first so WiFix and the plugin have your login.");
    }
    let exe = std::env::current_exe()
        .and_then(fs::canonicalize)
        .map_err(|e| format!("Could not find this program: {e}"))?;
    if found("systemctl") && found("nmcli") {
        wifix_service(&exe)?;
    } else {
        println!("Skipped WiFix: it needs systemd and NetworkManager.");
    }
    if found("omarchy") {
        omarchy_plugin(&exe)?;
        keybindings()?;
    }
    Ok(())
}

fn config_home() -> PathBuf {
    std::env::var_os("XDG_CONFIG_HOME")
        .filter(|v| !v.is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(std::env::var_os("HOME").unwrap_or_default()).join(".config"))
}

fn wifix_service(exe: &Path) -> CliResult<()> {
    let dir = config_home().join("systemd/user");
    fs::create_dir_all(&dir).map_err(|e| format!("Could not create {}: {e}", dir.display()))?;
    let unit = format!(
        "[Unit]\n\
         Description=Bunkialo WiFix: keep the campus portal logged in\n\
         After=NetworkManager.service\n\n\
         [Service]\n\
         ExecStart=\"{}\" wifix daemon\n\
         Restart=always\n\
         RestartSec=5\n\n\
         [Install]\n\
         WantedBy=default.target\n",
        exe.display()
    );
    let path = dir.join(UNIT);
    write(&path, &unit)?;
    run_ok("systemctl", &["--user", "daemon-reload"])?;
    run_ok("systemctl", &["--user", "enable", UNIT])?;
    // Restart so a changed binary or unit takes effect now.
    run_ok("systemctl", &["--user", "restart", UNIT])?;
    println!("WiFix is running and starts with your session ({UNIT}).");
    Ok(())
}

fn omarchy_plugin(exe: &Path) -> CliResult<()> {
    let dir = config_home().join("omarchy/plugins").join(PLUGIN_ID);
    // An install from the old `omarchy plugin add` is a git clone of the whole repo.
    if dir.join(".git").exists() || dir.is_symlink() {
        run_ok("omarchy", &["plugin", "remove", PLUGIN_ID, "--yes"])?;
    } else if dir.exists() && !dir.join(MARKER).exists() {
        println!(
            "Kept your own Bunkialo plugin in {}; remove that folder to let `bunkialo setup` manage it.",
            dir.display()
        );
        return Ok(());
    }
    let staged = dir.with_file_name(format!(".{PLUGIN_ID}.new"));
    let _ = fs::remove_dir_all(&staged);
    fs::create_dir_all(&staged).map_err(|e| format!("Could not create {}: {e}", staged.display()))?;
    for (name, text) in PLUGIN {
        let text = if name == "Cli.js" {
            text.replace("@BUNKIALO_EXE@", &exe.display().to_string().replace('\\', "\\\\").replace('"', "\\\""))
        } else {
            text.to_string()
        };
        write(&staged.join(name), &text)?;
    }
    write(&staged.join(MARKER), "Written by `bunkialo setup`; rerun it to update.\n")?;
    let staged_arg = staged.display().to_string();
    run_ok("omarchy", &["plugin", "validate", &staged_arg])?;
    // Whole-folder swap: files from older plugin versions do not linger.
    if dir.exists() {
        fs::remove_dir_all(&dir).map_err(|e| format!("Could not replace {}: {e}", dir.display()))?;
    }
    fs::rename(&staged, &dir).map_err(|e| format!("Could not install {}: {e}", dir.display()))?;
    if found("omarchy-shell") {
        let _ = quiet("omarchy-shell", &["shell", "rescanPlugins"]);
    }
    run_ok("omarchy", &["plugin", "enable", PLUGIN_ID])?;
    println!("Bunkialo plugin installed in {}.", dir.display());
    Ok(())
}

fn keybindings() -> CliResult<()> {
    let path = config_home().join("hypr/bindings.lua");
    let current = match fs::read_to_string(&path) {
        Ok(current) => current,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => String::new(),
        Err(e) => return Err(format!("Could not read {}; it was left unchanged: {e}", path.display())),
    };
    if current.contains("shell toggle noel.bunkialo") && current.contains("noel.bunkialo showWifix") {
        return Ok(());
    }
    let block = "\n-- Bunkialo\n\
        hl.unbind(\"SUPER + B\")\n\
        o.bind(\"SUPER + B\", \"Bunkialo\", \"omarchy-shell shell toggle noel.bunkialo\")\n\
        hl.unbind(\"SUPER + SHIFT + B\")\n\
        o.bind(\"SUPER + SHIFT + B\", \"WiFix\", \"sh -c 'quickshell ipc -p /usr/share/omarchy/shell -n call noel.bunkialo showWifix; omarchy-shell shell toggle noel.bunkialo'\")\n";
    write(&path, &format!("{current}{block}"))?;
    if found("hyprctl") {
        let _ = quiet("hyprctl", &["reload"]);
    }
    println!("Keybindings: Super + B opens Bunkialo, Super + Shift + B opens WiFix.");
    Ok(())
}

fn write(path: &Path, text: &str) -> CliResult<()> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| format!("Could not create {}: {e}", dir.display()))?;
    }
    fs::write(path, text).map_err(|e| format!("Could not write {}: {e}", path.display()))
}

fn found(program: &str) -> bool {
    std::env::var_os("PATH").is_some_and(|paths| std::env::split_paths(&paths).any(|dir| dir.join(program).is_file()))
}

fn quiet(program: &str, args: &[&str]) -> std::io::Result<std::process::Output> {
    Command::new(program).args(args).stdin(Stdio::null()).output()
}

fn run_ok(program: &str, args: &[&str]) -> CliResult<()> {
    let out = quiet(program, args).map_err(|e| format!("Could not run {program}: {e}"))?;
    if out.status.success() {
        return Ok(());
    }
    let detail = String::from_utf8_lossy(&out.stderr).trim().to_string();
    Err(format!("`{program} {}` failed: {detail}", args.join(" ")))
}

#[cfg(test)]
mod tests {
    use super::*;

    // A plugin file added to the folder but not here would be missing on laptops.
    #[test]
    fn every_plugin_file_is_embedded() {
        let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../omarchy-plugin");
        for entry in fs::read_dir(dir).unwrap().flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if entry.path().is_file() && name != "README.md" {
                assert!(PLUGIN.iter().any(|(file, _)| *file == name), "{name} is not embedded");
            }
        }
    }
}
