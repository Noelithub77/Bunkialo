use crate::cli::AuthCommand;
use crate::common::{input, CliResult};
use std::env;

pub(crate) fn run(command: AuthCommand) -> CliResult<()> {
    match command {
        AuthCommand::Status => {
            println!("Saved logins: {} ({})", crate::store::NAME, crate::store::location());
            for (name, envs, accounts) in [
                (
                    "LMS",
                    ["BUNKIALO_LMS_USERNAME", "BUNKIALO_LMS_PASSWORD"],
                    ["lms.username", "lms.password"],
                ),
                (
                    "Attendance",
                    ["BUNKIALO_ATTENDANCE_EMAIL", "BUNKIALO_ATTENDANCE_PASSWORD"],
                    ["attendance.email", "attendance.password"],
                ),
            ] {
                let configured = (0..2).all(|i| {
                    env::var(envs[i]).map(|s| !s.is_empty()).unwrap_or(false)
                        || env::var(envs[i].replacen("BUNKIALO_", "ACADS_", 1))
                            .map(|s| !s.is_empty())
                            .unwrap_or(false)
                        || crate::store::get(accounts[i]).is_some()
                });
                println!(
                    "{name} credentials: {}",
                    if configured { "configured" } else { "not configured" }
                );
            }
            Ok(())
        }
        AuthCommand::Store => {
            let username = input("LMS username: ")?;
            let password = rpassword::prompt_password("LMS password: ")
                .map_err(|_| "Could not read password prompt.".to_string())?;
            let email = input("Attendance email: ")?;
            let attendance = rpassword::prompt_password("Attendance password: ")
                .map_err(|_| "Could not read password prompt.".to_string())?;
            if [&username, &password, &email, &attendance].iter().any(|v| v.is_empty()) {
                return Err("Nothing was saved because one or more fields were empty.".into());
            }
            crate::store::set_all(&[
                ("lms.username", &username),
                ("lms.password", &password),
                ("attendance.email", &email),
                ("attendance.password", &attendance),
            ])?;
            println!("Credentials saved in {}.", crate::store::location());
            Ok(())
        }
    }
}
