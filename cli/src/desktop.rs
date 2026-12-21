//! `bunkialo desktop`: one JSON snapshot for the Omarchy plugin, so the plugin
//! holds no credentials and no data of its own.

use crate::common::{CliResult, UA};
use crate::data;
use serde_json::{json, Value};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

const WORKER: &str = "https://bunkialo.noelmcv7.workers.dev/api/desktop/snapshot";

pub(crate) fn run(refresh: bool) -> CliResult<()> {
    let username = crate::store::get("lms.username");
    let timetable = data::timetable(refresh);
    let choice = match data::saved_choice() {
        Some(choice) => Some(choice),
        None => username.as_deref().map(|u| timetable.defaults(u)).transpose()?.flatten(),
    };
    let (slots, timetable_error) = match choice.as_ref().filter(|c| c.batch > 0) {
        Some(choice) => match timetable.slots(choice) {
            Ok(slots) => (slots, None),
            Err(error) => (Vec::new(), Some(error)),
        },
        None => (Vec::new(), Some("Run `bunkialo login` to pick your classes.".to_string())),
    };
    let (mess, mess_error) = match data::mess(refresh) {
        Ok(menu) => (menu, None),
        Err(error) => (json!([]), Some(error)),
    };
    let (notifications, notifications_error) = match notifications() {
        Ok(rows) => (rows, None),
        Err(error) => (json!([]), Some(error)),
    };
    let snapshot = json!({
        "generatedAt": SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0),
        "timetable": slots,
        "notifications": notifications,
        "mess": mess,
        "source": timetable.from,
        "choice": choice,
        "errors": {
            "timetable": timetable_error,
            "mess": mess_error,
            "notifications": notifications_error,
        },
    });
    println!("{snapshot}");
    Ok(())
}

/// LMS notifications through the Bunkialo worker, with the saved logins.
fn notifications() -> CliResult<Value> {
    let get = |key: &str| crate::store::get(key).ok_or("Run `bunkialo login` first.".to_string());
    let mut credentials = serde_json::Map::new();
    credentials.insert(get("lms.username")?, Value::String(get("lms.password")?));
    credentials.insert(get("attendance.email")?, Value::String(get("attendance.password")?));
    let response = reqwest::blocking::Client::builder()
        .user_agent(UA)
        .timeout(Duration::from_secs(25))
        .build()
        .map_err(|e| e.to_string())?
        .get(WORKER)
        .header("Authorization", format!("Credentials {}", Value::Object(credentials)))
        .send()
        .map_err(|e| format!("Notifications unavailable: {}", e.without_url()))?;
    if !response.status().is_success() {
        return Err(format!("Notifications unavailable (HTTP {})", response.status()));
    }
    let body: Value = response.json().map_err(|_| "Notifications unavailable (bad response)".to_string())?;
    Ok(body.get("notifications").cloned().unwrap_or_else(|| json!([])))
}
