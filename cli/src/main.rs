mod attendance;
mod auth;
mod browser;
mod cli;
mod common;
mod data;
mod desktop;
mod github;
mod lms;
mod login;
mod setup;
mod store;
mod update;
mod wifix;

use clap::Parser;
use cli::{Cli, Command};

fn main() {
    let alias = std::env::args_os().next().is_some_and(|path| {
        std::path::Path::new(&path).file_stem() == Some(std::ffi::OsStr::new("wifix"))
    });
    // Before parsing, so even a bare `bunkialo` checks; never from `update` or the daemon.
    let args: Vec<String> = std::env::args().skip(1).take(2).collect();
    let words: Vec<&str> = args.iter().map(String::as_str).collect();
    if !matches!((alias, words.as_slice()), (false, ["update", ..] | ["wifix", "daemon", ..]) | (true, ["daemon", ..])) {
        update::announce();
        update::in_background();
    }
    let result = if alias {
        wifix::run(cli::WifixCli::parse().command)
    } else {
        let cli = Cli::parse();
        match cli.command {
            Command::Login => login::run(),
            Command::Auth { command } => auth::run(command),
            Command::Lms { command } => lms::run(command),
            Command::Attendance { command } => attendance::run(command),
            Command::Leave { command } => attendance::leave::run(command),
            Command::Wifix { command } => wifix::run(command),
            Command::Desktop { refresh } => desktop::run(refresh),
            Command::Update { quiet } => update::run(quiet),
            Command::Setup => setup::run(),
        }
    };
    if let Err(error) = result {
        eprintln!("bunkialo: {error}");
        std::process::exit(2);
    }
}
