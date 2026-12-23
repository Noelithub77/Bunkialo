use super::client::Attendance;
use super::commands::{collect_personal_leave, print_app_result, with_session};
use crate::cli::LeaveCommand;
use crate::common::*;
use chrono::{DateTime, Local, NaiveDate, TimeZone};
use serde_json::{json, Value};
use std::io::{self, IsTerminal};

const LEAVES: &str = "/api/students/me/leaves";
const REVIEWERS: [(&str, &str); 4] = [("advisor", "advisor"), ("warden", "warden"), ("hod", "HoD"), ("dean", "dean")];

#[derive(Debug, PartialEq)]
enum State {
    Waiting(&'static str),
    TurnedDown(&'static str),
    Approved,
    Out,
    Over,
    Withdrawn,
    Unknown(String),
}

impl State {
    fn text(&self) -> String {
        match self {
            State::Waiting(who) => format!("Waiting for the {who}"),
            State::TurnedDown(who) => format!("Turned down by the {who}"),
            State::Approved => "Approved".into(),
            State::Out => "Approved, you are out".into(),
            State::Over => "Approved".into(),
            State::Withdrawn => "Withdrawn".into(),
            State::Unknown(status) => status.clone(),
        }
    }
    fn is_current(&self) -> bool {
        matches!(self, State::Waiting(_) | State::Approved | State::Out | State::Unknown(_))
    }
}

/// Day scholars need only their advisor. A leave longer than the limit also needs the HoD and dean.
fn route(item: &Value, long_leave_days: i64) -> usize {
    if item.get("faOnly").and_then(Value::as_bool).unwrap_or(false) {
        1
    } else if item.get("workingDays").and_then(Value::as_i64).unwrap_or(0) > long_leave_days {
        4
    } else {
        2
    }
}

fn state(item: &Value, long_leave_days: i64, now: DateTime<Local>) -> State {
    let status = value_string(item, "status");
    let approvals = match status.as_str() {
        "SUBMITTED" => 0,
        "FA_APPROVED" => 1,
        "WARDEN_APPROVED" => 2,
        "HOD_APPROVED" => 3,
        "DEAN_APPROVED" | "APPROVED" => 4,
        "FA_REJECTED" => return State::TurnedDown("advisor"),
        "WARDEN_REJECTED" => return State::TurnedDown("warden"),
        "HOD_REJECTED" => return State::TurnedDown("HoD"),
        "DEAN_REJECTED" => return State::TurnedDown("dean"),
        "WITHDRAWN" => return State::Withdrawn,
        _ => return State::Unknown(status),
    };
    if approvals < route(item, long_leave_days) {
        return State::Waiting(REVIEWERS[approvals].1);
    }
    let returned = item.get("returnedAt").is_some_and(|value| !value.is_null());
    if returned || moment(item, "intendedReturnAt", "toDate", true).is_some_and(|back| back < now) {
        State::Over
    } else if item.get("exitedAt").is_some_and(|value| !value.is_null()) {
        State::Out
    } else {
        State::Approved
    }
}

/// The planned time, or the edge of the leave day when the portal has none.
fn moment(item: &Value, time: &str, day: &str, end: bool) -> Option<DateTime<Local>> {
    if let Ok(at) = DateTime::parse_from_rfc3339(&value_string(item, time)) {
        return Some(at.with_timezone(&Local));
    }
    let date = NaiveDate::parse_from_str(value_string(item, day).get(..10)?, "%Y-%m-%d").ok()?;
    let clock = if end { date.and_hms_opt(23, 59, 0)? } else { date.and_hms_opt(0, 0, 0)? };
    Local.from_local_datetime(&clock).single()
}

pub(super) fn readable(at: DateTime<Local>) -> String {
    at.format("%a %-d %b, %-I:%M %P").to_string().replace(":00 ", " ")
}

fn trip(item: &Value) -> String {
    let edge = |time, day, end| moment(item, time, day, end).map(readable).unwrap_or_else(|| value_string(item, day));
    format!("{} to {}", edge("intendedExitAt", "fromDate", false), edge("intendedReturnAt", "toDate", true))
}

fn approvals(item: &Value, long_leave_days: i64) -> String {
    let short = |key: &str| {
        DateTime::parse_from_rfc3339(&value_string(item, key)).ok().map(|at| at.with_timezone(&Local).format("%-d %b").to_string())
    };
    let mut parts = vec![format!("Sent {}", short("submittedAt").unwrap_or_default())];
    for (key, name) in REVIEWERS.iter().take(route(item, long_leave_days)) {
        let name = format!("{}{}", name[..1].to_uppercase(), &name[1..]);
        parts.push(match short(&format!("{key}ActionAt")) {
            Some(date) => format!("{name} {date}"),
            None => format!("{name} waiting"),
        });
    }
    parts.join(" | ")
}

fn status(client: &Attendance, as_json: bool) -> CliResult<()> {
    let page = client.get(LEAVES)?;
    let limit = page.get("hodDeanThresholdDays").and_then(Value::as_i64).unwrap_or(2);
    let now = Local::now();
    let mut items = value_arr(&page, "items");
    items.sort_by_key(|item| std::cmp::Reverse(value_string(item, "submittedAt")));
    if as_json {
        for item in &mut items {
            let text = state(item, limit, now).text();
            item["state"] = json!(text);
        }
        print_json(&json!({ "hodDeanThresholdDays": limit, "items": items }));
        return Ok(());
    }
    print!("{}", report(items, limit, now));
    Ok(())
}

fn report(items: Vec<Value>, limit: i64, now: DateTime<Local>) -> String {
    let (current, past): (Vec<Value>, Vec<Value>) = items.into_iter().partition(|item| state(item, limit, now).is_current());
    let mut lines = Vec::new();
    if current.is_empty() {
        lines.push("No leave in progress. Run `bunkialo leave apply` to ask for one.".to_string());
    }
    for item in &current {
        lines.push(state(item, limit, now).text());
        lines.extend([trip(item), value_string(item, "reason"), approvals(item, limit)].map(|line| format!("  {line}")));
    }
    if !past.is_empty() {
        lines.push("\nPast leaves".to_string());
        lines.extend(past.iter().map(|item| {
            format!("  {} | {} | {}", trip(item), state(item, limit, now).text(), value_string(item, "reason"))
        }));
    }
    lines.join("\n") + "\n"
}

/// Nothing is sent until the student has seen the whole request and typed the phrase.
pub(super) fn apply(client: &Attendance, dry_run: bool) -> CliResult<()> {
    if !io::stdin().is_terminal() {
        return Err("Leave applications require an interactive terminal for private fields and final confirmation.".into());
    }
    let payload = collect_personal_leave()?;
    println!("\nCheck your leave request");
    println!("  Leave days: {} to {}", value_string(&payload, "fromDate"), value_string(&payload, "toDate"));
    for (label, key) in [("Leaving", "intendedExitAt"), ("Back", "intendedReturnAt")] {
        let at = moment(&payload, key, "fromDate", false).map(readable).unwrap_or_default();
        println!("  {label}: {at}");
    }
    for (label, key) in [("Reason", "reason"), ("Going to", "destinationAddress"), ("Phone", "contactNumber")] {
        println!("  {label}: {}", value_string(&payload, key));
    }
    if dry_run {
        println!("Dry run only: no application was sent.");
        return Ok(());
    }
    println!("This sends a real request to your advisor, who contacts your parents.");
    if input("Type APPLY LEAVE to send it: ")? != "APPLY LEAVE" {
        println!("Cancelled; no leave application was sent.");
        return Ok(());
    }
    let response = client.request_json(LEAVES, Some(&payload), true)?;
    print_app_result("Personal leave", &response);
    Ok(())
}

pub(crate) fn run(command: Option<LeaveCommand>) -> CliResult<()> {
    with_session(|client, _| match command.unwrap_or(LeaveCommand::Status { json: false }) {
        LeaveCommand::Status { json } => status(client, json),
        LeaveCommand::Apply { dry_run } => apply(client, dry_run),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn leave(status: &str, working_days: i64) -> Value {
        json!({
            "status": status, "workingDays": working_days, "faOnly": false, "fromDate": "2027-01-09", "toDate": "2027-01-10",
            "intendedExitAt": null, "intendedReturnAt": null, "exitedAt": null, "returnedAt": null,
        })
    }
    fn on(day: u32) -> DateTime<Local> {
        Local.with_ymd_and_hms(2027, 1, day, 10, 0, 0).unwrap()
    }

    #[test]
    fn the_wardens_yes_ends_a_short_leave_but_sends_a_long_one_to_the_hod() {
        assert_eq!(state(&leave("WARDEN_APPROVED", 2), 2, on(6)), State::Approved);
        assert_eq!(state(&leave("WARDEN_APPROVED", 3), 2, on(6)), State::Waiting("HoD"));
        assert_eq!(state(&leave("HOD_APPROVED", 3), 2, on(6)), State::Waiting("dean"));
    }

    #[test]
    fn a_day_scholar_needs_only_the_advisor() {
        let mut item = leave("FA_APPROVED", 3);
        assert_eq!(state(&item, 2, on(6)), State::Waiting("warden"));
        item["faOnly"] = json!(true);
        assert_eq!(state(&item, 2, on(6)), State::Approved);
    }

    #[test]
    fn an_approved_leave_is_over_once_its_last_day_ends() {
        assert_eq!(state(&leave("WARDEN_APPROVED", 0), 2, on(10)), State::Approved);
        assert_eq!(state(&leave("WARDEN_APPROVED", 0), 2, on(11)), State::Over);
    }

    #[test]
    fn a_status_added_later_by_the_portal_is_shown_as_it_is() {
        assert_eq!(state(&leave("GATE_HOLD", 0), 2, on(6)).text(), "GATE_HOLD");
    }

    #[test]
    fn the_report_shows_who_is_left_to_approve_and_keeps_old_leaves_apart() {
        let mut open = leave("FA_APPROVED", 0);
        open["reason"] = json!("Going home");
        open["submittedAt"] = json!(on(5).to_rfc3339());
        open["advisorActionAt"] = json!(on(6).to_rfc3339());
        open["intendedExitAt"] = json!(Local.with_ymd_and_hms(2027, 1, 8, 17, 30, 0).unwrap().to_rfc3339());
        open["intendedReturnAt"] = json!(Local.with_ymd_and_hms(2027, 1, 10, 21, 0, 0).unwrap().to_rfc3339());
        let mut old = open.clone();
        old["status"] = json!("WARDEN_REJECTED");
        assert_eq!(report(vec![open, old], 2, on(6)), "\
Waiting for the warden
  Fri 8 Jan, 5:30 pm to Sun 10 Jan, 9 pm
  Going home
  Sent 5 Jan | Advisor 6 Jan | Warden waiting

Past leaves
  Fri 8 Jan, 5:30 pm to Sun 10 Jan, 9 pm | Turned down by the warden | Going home
");
    }
}
