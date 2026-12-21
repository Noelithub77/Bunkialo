# Bunkialo Omarchy plugin

A compact panel for your timetable, today's meals, LMS notifications and the
campus portal (WiFix), one click from the bar.

![Bunkialo Omarchy plugin panel](../assets/omarchy-plugin-panel.png)

## Install

Install the [Bunkialo CLI](../cli/README.md), sign in, then:

```bash
bunkialo setup
```

This writes the plugin (built into the CLI, so the two always match), enables
it, starts the WiFix service and adds the shortcuts: `SUPER+B` for the panel and
`SUPER+SHIFT+B` for WiFix. Rerun it after an update. A plugin folder that
`bunkialo setup` did not write is left alone.

## How it works

The plugin holds no logins. It runs `bunkialo desktop` for the timetable, mess
menu and notifications, about every 30 minutes and when you press refresh, and
keeps the last result for a quick start. Campus portal state comes from the
WiFix service's status file, `$XDG_RUNTIME_DIR/bunkialo/wifix.json`; its
buttons run `bunkialo wifix login` and `bunkialo wifix logout`.

Your classes come from the timetable published in this repo and the classes you
picked when signing in; run `bunkialo login` again to change them.

## Tests

```sh
omarchy-plugin/tests/run.sh          # service against a fake CLI, in an OmaBox
python3 tests/omarchy/test_panel.py  # panel error button, in an OmaBox
```
