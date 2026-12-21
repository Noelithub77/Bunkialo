//! Timetable and mess menu, read from `src/data/*.ts` in the public repo.
//! Each file is fetched at most hourly with its ETag, so unchanged data costs
//! a 304; the last copy that parsed is kept, and the copy built into this
//! binary is the floor when offline.

pub(crate) mod literal;

use crate::common::{cache_dir, config_dir, CliResult, UA};
use literal::{Module, Value};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value as Json};
use std::collections::BTreeMap;
use std::fs;
use std::path::PathBuf;
use std::time::{Duration, SystemTime};

const RAW: &str = "https://raw.githubusercontent.com/Noelithub77/Bunkialo/main/src/data/";
const MAX_AGE: Duration = Duration::from_secs(3600);
const BUILT_IN: [(&str, &str); 2] = [
    ("timetable.ts", include_str!("../../../src/data/timetable.ts")),
    ("mess.ts", include_str!("../../../src/data/mess.ts")),
];

/// A data file: the newest copy that parses.
fn source(name: &str, force: bool) -> (Module, &'static str) {
    let dir = cache_dir().join("data");
    let cached = dir.join(name);
    let stale = force
        || fs::metadata(&cached)
            .and_then(|m| m.modified())
            .map(|at| SystemTime::now().duration_since(at).unwrap_or_default() > MAX_AGE)
            .unwrap_or(true);
    if stale {
        if let Err(error) = crate::common::retrying(2, || refresh(name, &dir)) {
            eprintln!("Bunkialo data: {name}: {error}; keeping the copy it has.");
        }
    }
    if let Some(module) = fs::read_to_string(&cached).ok().and_then(|src| Module::parse(&src).ok()) {
        return (module, "github");
    }
    let built_in = BUILT_IN.iter().find(|(file, _)| *file == name).map(|(_, src)| *src).unwrap_or("");
    (Module::parse(built_in).expect("the built-in data parses (checked by tests)"), "built-in")
}

fn refresh(name: &str, dir: &PathBuf) -> CliResult<()> {
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let target = dir.join(name);
    let etag_path = dir.join(format!("{name}.etag"));
    let client = reqwest::blocking::Client::builder()
        .user_agent(UA)
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;
    let mut request = client.get(format!("{RAW}{name}"));
    if target.exists() {
        if let Ok(etag) = fs::read_to_string(&etag_path) {
            request = request.header(reqwest::header::IF_NONE_MATCH, etag.trim());
        }
    }
    let response = request.send().map_err(|e| e.without_url().to_string())?;
    if response.status() == reqwest::StatusCode::NOT_MODIFIED {
        // Unchanged: mark the copy fresh for another hour.
        let _ = fs::File::options().append(true).open(&target).and_then(|f| f.set_modified(SystemTime::now()));
        return Ok(());
    }
    if !response.status().is_success() {
        return Err(format!("GitHub returned HTTP {}", response.status()));
    }
    let etag = response.headers().get(reqwest::header::ETAG).and_then(|v| v.to_str().ok()).map(str::to_owned);
    let body = response.text().map_err(|e| e.to_string())?;
    // Keep the last good copy when the new one does not parse.
    Module::parse(&body).map_err(|e| format!("new copy does not parse ({e})"))?;
    let staged = dir.join(format!("{name}.tmp"));
    fs::write(&staged, &body).and_then(|_| fs::rename(&staged, &target)).map_err(|e| e.to_string())?;
    if let Some(etag) = etag {
        let _ = fs::write(etag_path, etag);
    }
    Ok(())
}

/// The classes picked once on the sign-in page, like the app's timetable setup.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct Choice {
    pub semester: u32,
    pub branch: String,
    pub batch: u32,
    /// Elective or shared-section choice id -> section, e.g. "ioe321" -> "B2".
    pub sections: BTreeMap<String, String>,
}

fn choice_path() -> PathBuf {
    config_dir().join("timetable.json")
}

pub(crate) fn saved_choice() -> Option<Choice> {
    serde_json::from_slice(&fs::read(choice_path()).ok()?).ok()
}

pub(crate) fn save_choice(choice: &Choice) -> CliResult<()> {
    fs::create_dir_all(config_dir()).map_err(|e| e.to_string())?;
    fs::write(choice_path(), serde_json::to_vec_pretty(choice).map_err(|e| e.to_string())?)
        .map_err(|e| format!("Could not save your classes: {e}"))
}

/// The published timetable: term, courses and every page.
pub(crate) struct Timetable {
    module: Module,
    pub from: &'static str,
}

pub(crate) fn timetable(force: bool) -> Timetable {
    let (module, from) = source("timetable.ts", force);
    Timetable { module, from }
}

fn need(value: CliResult<Value>, what: &str) -> CliResult<Value> {
    value.map_err(|e| format!("timetable.ts no longer matches the reader ({what}: {e}); update bunkialo"))
}

impl Timetable {
    /// Defaults from a roll number such as 2024BCS0123: semester, branch, batch.
    pub fn defaults(&self, username: &str) -> CliResult<Option<Choice>> {
        let roll = username.trim().to_uppercase();
        let (Some(year), Some(branch), Some(suffix)) = (roll.get(..4), roll.get(4..7), roll.get(7..)) else {
            return Ok(None);
        };
        let (Ok(year), Ok(suffix)) = (year.parse::<f64>(), suffix.parse::<u32>()) else { return Ok(None) };
        let intakes = need(self.module.value("intakes"), "intakes")?;
        let Some(intake) = intakes.arr().unwrap_or(&[]).iter().find(|i| i.get("year").and_then(Value::num) == Some(year)) else {
            return Ok(None);
        };
        let semester = intake.get("semester").and_then(Value::num).unwrap_or(0.0) as u32;
        let batch_count = intake.get("batchCount").and_then(Value::num).unwrap_or(0.0) as u32;
        let batches = self.batches(semester, branch)?;
        let batch = match batches.as_slice() {
            [only] => *only,
            _ if batch_count > 0 && batches.len() as u32 == batch_count => suffix % batch_count + 1,
            _ => 0,
        };
        Ok(Some(Choice { semester, branch: branch.into(), batch, sections: BTreeMap::new() }))
    }

    fn programme(&self, branch: &str) -> CliResult<Option<String>> {
        let branches = need(self.module.value("branches"), "branches")?;
        Ok(branches.get(branch).and_then(|b| b.get("programme")).and_then(Value::str).map(str::to_owned))
    }

    fn pages(&self, semester: u32, branch: &str) -> CliResult<Option<Value>> {
        let Some(programme) = self.programme(branch)? else { return Ok(None) };
        let schedules = need(self.module.value("schedules"), "schedules")?;
        Ok(schedules.get(&semester.to_string()).and_then(|s| s.get(&programme)).cloned())
    }

    pub fn batches(&self, semester: u32, branch: &str) -> CliResult<Vec<u32>> {
        Ok(self
            .pages(semester, branch)?
            .and_then(|pages| pages.obj().map(|f| f.iter().filter_map(|(k, _)| k.parse().ok()).collect()))
            .unwrap_or_default())
    }

    /// Everything the sign-in page needs to offer choices.
    pub fn options(&self) -> CliResult<Json> {
        let intakes = need(self.module.value("intakes"), "intakes")?;
        let branches = need(self.module.value("branches"), "branches")?;
        let mut semesters = Vec::new();
        for intake in intakes.arr().unwrap_or(&[]) {
            let semester = intake.get("semester").and_then(Value::num).unwrap_or(0.0) as u32;
            let mut per_branch = serde_json::Map::new();
            for (code, branch) in branches.obj().unwrap_or(&[]) {
                let mut batches = Vec::new();
                for batch in self.batches(semester, code)? {
                    let page = self.page(semester, code, batch)?;
                    let choices: Vec<Json> = page
                        .as_ref()
                        .and_then(|p| p.get("choices"))
                        .and_then(Value::arr)
                        .unwrap_or(&[])
                        .iter()
                        .map(|c| {
                            json!({
                                "id": c.get("id").and_then(Value::str),
                                "title": c.get("title").and_then(Value::str),
                                "sections": c.get("options").and_then(Value::arr).unwrap_or(&[]).iter()
                                    .filter_map(|o| o.get("section").and_then(Value::str)).collect::<Vec<_>>(),
                            })
                        })
                        .collect();
                    batches.push(json!({ "batch": batch, "choices": choices }));
                }
                if !batches.is_empty() {
                    per_branch.insert(code.clone(), json!({
                        "name": branch.get("name").and_then(Value::str),
                        "batches": batches,
                    }));
                }
            }
            semesters.push(json!({ "semester": semester, "year": intake.get("year").and_then(Value::num), "branches": per_branch }));
        }
        Ok(json!({ "semesters": semesters }))
    }

    /// A choice from the sign-in page, kept only if the timetable publishes it.
    pub fn accept(&self, mut choice: Choice) -> CliResult<Choice> {
        let Some(page) = self.page(choice.semester, &choice.branch, choice.batch)? else {
            return Err("Pick a semester, branch and batch from the list.".into());
        };
        let groups = page.get("choices").and_then(Value::arr).unwrap_or(&[]).to_vec();
        choice.sections.retain(|id, section| {
            groups.iter().any(|g| {
                g.get("id").and_then(Value::str) == Some(id.as_str())
                    && g.get("options").and_then(Value::arr).unwrap_or(&[]).iter()
                        .any(|o| o.get("section").and_then(Value::str) == Some(section.as_str()))
            })
        });
        Ok(choice)
    }

    fn page(&self, semester: u32, branch: &str, batch: u32) -> CliResult<Option<Value>> {
        Ok(self.pages(semester, branch)?.and_then(|p| p.get(&batch.to_string()).cloned()))
    }

    /// The week's classes for a choice, in the desktop plugin's slot shape.
    pub fn slots(&self, choice: &Choice) -> CliResult<Vec<Json>> {
        let Some(page) = self.page(choice.semester, &choice.branch, choice.batch)? else {
            return Err("Your saved classes are not in the current timetable; run `bunkialo login` to pick them again.".into());
        };
        let term = need(self.module.value("term"), "term")?;
        let term_id = term.get("id").and_then(Value::str).unwrap_or("term");
        let courses = need(self.module.value("courses"), "courses")?;
        let mut classes: Vec<Value> = page.get("classes").and_then(Value::arr).unwrap_or(&[]).to_vec();
        for group in page.get("choices").and_then(Value::arr).unwrap_or(&[]) {
            let id = group.get("id").and_then(Value::str).unwrap_or("");
            let Some(section) = choice.sections.get(id) else { continue };
            let picked = group
                .get("options")
                .and_then(Value::arr)
                .unwrap_or(&[])
                .iter()
                .find(|o| o.get("section").and_then(Value::str) == Some(section));
            if let Some(option) = picked {
                classes.extend(option.get("classes").and_then(Value::arr).unwrap_or(&[]).iter().cloned());
            }
        }
        let mut slots = Vec::new();
        for class in &classes {
            let field = |i: usize| class.get(&i.to_string());
            let (Some(day), Some(start), Some(end), Some(kind), Some(code)) = (
                field(0).and_then(Value::num),
                field(1).and_then(Value::str),
                field(2).and_then(Value::str),
                field(3).and_then(Value::str),
                field(4).and_then(Value::str),
            ) else {
                return Err("timetable.ts has a class row the reader does not understand; update bunkialo".into());
            };
            slots.push(json!({
                "id": format!("{term_id}:{code}:{day}:{start}"),
                "courseId": format!("{term_id}:{code}"),
                "courseCode": code,
                "courseName": courses.get(code).and_then(Value::str).unwrap_or(code),
                "dayOfWeek": day as u8,
                "startTime": start,
                "endTime": end,
                "sessionType": kind,
                "faculty": field(5).and_then(Value::str),
                "room": field(6).and_then(Value::str),
            }));
        }
        slots.sort_by_key(|s| (s["dayOfWeek"].as_u64(), s["startTime"].as_str().map(str::to_owned)));
        Ok(slots)
    }
}

/// The weekly mess menu in the plugin's shape: days 0-6, each with its meals.
pub(crate) fn mess(force: bool) -> CliResult<Json> {
    menu_of(&source("mess.ts", force).0)
}

fn menu_of(module: &Module) -> CliResult<Json> {
    let err = |what: &str, e: String| format!("mess.ts no longer matches the reader ({what}: {e}); update bunkialo");
    let order = module.value("mealOrder").map_err(|e| err("mealOrder", e))?;
    let times = module.value("MEAL_TIMES").map_err(|e| err("MEAL_TIMES", e))?;
    let menu = module.value("MESS_MENU").map_err(|e| err("MESS_MENU", e))?;
    let mut days = Vec::new();
    for entry in menu.arr().unwrap_or(&[]) {
        let Value::Call(_, args) = entry else { return Err(err("MESS_MENU", "expected makeDayMenu(day, items)".into())) };
        let (Some(day), Some(items)) = (args.first().and_then(Value::num), args.get(1)) else {
            return Err(err("MESS_MENU", "expected makeDayMenu(day, items)".into()));
        };
        let meals: Vec<Json> = order
            .arr()
            .unwrap_or(&[])
            .iter()
            .filter_map(Value::str)
            .map(|kind| {
                let time = times.get(kind);
                let text = |key: &str| time.and_then(|t| t.get(key)).and_then(Value::str).unwrap_or("");
                json!({
                    "type": kind,
                    "name": text("name"),
                    "items": items.get(kind).and_then(Value::arr).unwrap_or(&[]).iter().filter_map(Value::str).collect::<Vec<_>>(),
                    "startTime": text("start"),
                    "endTime": text("end"),
                })
            })
            .collect();
        days.push(json!({ "day": day as u8, "meals": meals }));
    }
    Ok(Json::Array(days))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn built_in(name: &str) -> Module {
        Module::parse(BUILT_IN.iter().find(|(f, _)| *f == name).unwrap().1).unwrap()
    }

    // Guards the repo's data files: an edit the reader cannot follow fails CI
    // before any laptop downloads it.
    #[test]
    fn reads_the_repo_timetable_for_every_published_page() {
        let t = Timetable { module: built_in("timetable.ts"), from: "built-in" };
        let options = t.options().unwrap();
        let semesters = options["semesters"].as_array().unwrap();
        assert!(!semesters.is_empty());
        let mut pages = 0;
        for semester in semesters {
            for (branch, info) in semester["branches"].as_object().unwrap() {
                for batch in info["batches"].as_array().unwrap() {
                    let mut choice = Choice {
                        semester: semester["semester"].as_u64().unwrap() as u32,
                        branch: branch.clone(),
                        batch: batch["batch"].as_u64().unwrap() as u32,
                        sections: BTreeMap::new(),
                    };
                    for group in batch["choices"].as_array().unwrap() {
                        let first = group["sections"][0].as_str().unwrap().to_string();
                        choice.sections.insert(group["id"].as_str().unwrap().into(), first);
                    }
                    let slots = t.slots(&choice).unwrap();
                    assert!(!slots.is_empty(), "{choice:?}");
                    assert!(slots.iter().all(|s| s["dayOfWeek"].as_u64().unwrap() <= 6 && s["courseName"].is_string()));
                    pages += 1;
                }
            }
        }
        assert!(pages >= 10, "only {pages} pages read");
    }

    #[test]
    fn roll_number_defaults_follow_the_app() {
        let t = Timetable { module: built_in("timetable.ts"), from: "built-in" };
        let intake = &t.module.value("intakes").unwrap().arr().unwrap()[0].clone();
        let year = intake.get("year").and_then(Value::num).unwrap() as u32;
        let count = intake.get("batchCount").and_then(Value::num).unwrap() as u32;
        let choice = t.defaults(&format!("{year}BCS0007")).unwrap().unwrap();
        assert_eq!(choice.branch, "BCS");
        assert_eq!(choice.batch, if t.batches(choice.semester, "BCS").unwrap().len() as u32 == count { 7 % count + 1 } else { choice.batch });
        assert!(t.defaults("staff-account").unwrap().is_none());
    }

    #[test]
    fn reads_the_repo_mess_menu_for_the_whole_week() {
        let menu = menu_of(&built_in("mess.ts")).unwrap();
        let days = menu.as_array().unwrap();
        assert_eq!(days.len(), 7);
        for day in days {
            let meals = day["meals"].as_array().unwrap();
            assert_eq!(meals.len(), 4);
            assert!(meals.iter().all(|m| !m["items"].as_array().unwrap().is_empty() && m["startTime"].as_str().unwrap().len() == 5));
        }
    }

    #[test]
    fn accept_refuses_unpublished_classes_and_drops_unknown_sections() {
        let t = Timetable { module: built_in("timetable.ts"), from: "built-in" };
        let missing = Choice { semester: 2, branch: "BCS".into(), batch: 99, sections: BTreeMap::new() };
        assert!(t.accept(missing).is_err());
        let mut choice = t.defaults("2024BCS0001").unwrap().unwrap();
        choice.sections.insert("made-up".into(), "Z9".into());
        assert!(t.accept(choice).unwrap().sections.is_empty());
    }
}
