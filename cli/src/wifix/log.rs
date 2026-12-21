//! The daemon's event log: one JSON object per line in the state folder, so
//! `bunkialo wifix log` can show whether the portal stayed logged in.
//! Each line also goes to stderr, which systemd keeps in the journal.

use crate::common::{state_dir, CliResult};
use chrono::{Local, TimeZone};
use serde_json::{Map, Value};
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::PathBuf;

/// Past this size the log moves to `wifix.log.1`, so at most two are kept.
const MAX_BYTES: u64 = 512 * 1024;

pub(super) fn path() -> PathBuf {
    state_dir().join("wifix.log")
}

/// Appends one event; `fields` must be a JSON object.
pub(super) fn record(now: u64, event: &str, fields: Value) {
    let mut line = Map::new();
    line.insert("t".into(), now.into());
    line.insert("event".into(), event.into());
    if let Value::Object(fields) = fields {
        line.extend(fields);
    }
    let line = Value::Object(line);
    eprintln!("WiFix {}", describe(&line));
    if let Err(error) = append(&format!("{line}\n")) {
        eprintln!("WiFix: could not write {}: {error}", path().display());
    }
}

fn append(line: &str) -> std::io::Result<()> {
    let path = path();
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    if fs::metadata(&path).is_ok_and(|m| m.len() > MAX_BYTES) {
        fs::rename(&path, path.with_extension("log.1"))?;
    }
    OpenOptions::new().create(true).append(true).open(&path)?.write_all(line.as_bytes())
}

/// `bunkialo wifix log`: a reliability summary for the last day, then the latest events.
pub(super) fn show(count: usize, now: u64) -> CliResult<()> {
    let path = path();
    let mut lines: Vec<Value> = Vec::new();
    for file in [path.with_extension("log.1"), path.clone()] {
        if let Ok(text) = fs::read_to_string(&file) {
            lines.extend(text.lines().filter_map(|l| serde_json::from_str(l).ok()));
        }
    }
    if lines.is_empty() {
        println!("No WiFix events yet ({}).", path.display());
        return Ok(());
    }
    println!("{}", summary(&lines, now.saturating_sub(86_400)));
    println!();
    for line in &lines[lines.len().saturating_sub(count)..] {
        let t = line.get("t").and_then(Value::as_u64).unwrap_or(0);
        let at = Local
            .timestamp_opt(t as i64, 0)
            .single()
            .map(|at| at.format("%a %H:%M:%S").to_string())
            .unwrap_or_default();
        println!("{at}  {}", describe(line));
    }
    Ok(())
}

/// What a day of events says about reliability.
fn summary(lines: &[Value], since: u64) -> String {
    let recent = lines.iter().filter(|l| l.get("t").and_then(Value::as_u64).unwrap_or(0) >= since);
    let (mut logins, mut failed_logins, mut keepalives, mut failed_keepalives, mut drops, mut offline) =
        (0, 0, 0, 0, 0, 0u64);
    for line in recent {
        let ok = line.get("ok").and_then(Value::as_bool).unwrap_or(false);
        let text = |key: &str| line.get(key).and_then(Value::as_str).unwrap_or("");
        match text("event") {
            "login" if ok => logins += 1,
            "login" => failed_logins += 1,
            "keepalive" if ok => keepalives += 1,
            "keepalive" => failed_keepalives += 1,
            "state" if text("from") == "in" && matches!(text("to"), "required" | "unknown") => drops += 1,
            "state" if text("to") == "in" && matches!(text("from"), "required" | "unknown") => {
                offline += line.get("after").and_then(Value::as_u64).unwrap_or(0)
            }
            _ => {}
        }
    }
    let mut parts = vec![format!("Last 24 h: {logins} logins")];
    if failed_logins > 0 {
        parts.push(format!("{failed_logins} failed logins"));
    }
    parts.push(format!("{keepalives} keepalives"));
    if failed_keepalives > 0 {
        parts.push(format!("{failed_keepalives} failed keepalives"));
    }
    parts.push(match drops {
        0 => "no drops".to_string(),
        1 => format!("1 drop, offline {}", duration(offline)),
        n => format!("{n} drops, offline {} in all", duration(offline)),
    });
    parts.join(" · ")
}

fn describe(line: &Value) -> String {
    let text = |key: &str| line.get(key).and_then(Value::as_str).unwrap_or("").to_string();
    let num = |key: &str| line.get(key).and_then(Value::as_u64);
    let ok = line.get("ok").and_then(Value::as_bool);
    let took = num("ms").map(|ms| format!(" in {:.1} s", ms as f64 / 1000.0)).unwrap_or_default();
    let error = Some(text("error")).filter(|e| !e.is_empty()).map(|e| format!(": {e}")).unwrap_or_default();
    let event = text("event");
    match event.as_str() {
        "login" | "keepalive" | "logout" => {
            let result = if ok == Some(true) { "ok" } else { "failed" };
            let countdown = num("countdown")
                .filter(|c| *c > 0)
                .map(|c| format!(", portal timer {}", duration(c)))
                .unwrap_or_default();
            format!("{event} {result}{took}{countdown}{error}")
        }
        "check" => format!("check ({}) {}{took}{}", text("reason"), text("outcome"), on(&text("interface"))),
        "state" => format!("{} → {} after {}", text("from"), text("to"), duration(num("after").unwrap_or(0))),
        "network" => format!("network: {}", text("line")),
        "command" => format!("command: {}", text("name")),
        _ => format!("{event}{}{error}", Some(text("message")).filter(|m| !m.is_empty()).map(|m| format!(": {m}")).unwrap_or_default()),
    }
}

fn on(interface: &str) -> String {
    if interface.is_empty() {
        String::new()
    } else {
        format!(" on {interface}")
    }
}

fn duration(seconds: u64) -> String {
    match seconds {
        0..=89 => format!("{seconds} s"),
        90..=5399 => format!("{} min", (seconds + 30) / 60),
        _ => format!("{:.1} h", seconds as f64 / 3600.0),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn line(text: &str) -> Value {
        serde_json::from_str(text).unwrap()
    }

    #[test]
    fn summary_counts_drops_and_offline_time_only_from_logged_in() {
        let lines = [
            line(r#"{"t":100,"event":"state","from":"in","to":"required","after":3600}"#),
            line(r#"{"t":106,"event":"state","from":"required","to":"in","after":6}"#),
            // Leaving campus is not a drop.
            line(r#"{"t":200,"event":"state","from":"in","to":"none","after":94}"#),
            line(r#"{"t":300,"event":"state","from":"none","to":"in","after":100}"#),
            line(r#"{"t":5,"event":"state","from":"in","to":"unknown","after":1}"#),
        ];
        assert_eq!(summary(&lines, 50), "Last 24 h: 0 logins · 0 keepalives · 1 drop, offline 6 s");
    }
}
