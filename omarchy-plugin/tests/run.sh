#!/usr/bin/env bash
# Loads the plugin's service in an isolated OmaBox with a fake `bunkialo` CLI:
# the snapshot reaches the service, the WiFix status file is read, a failed
# notification fetch keeps the ones shown, and buttons call the CLI.
set -euo pipefail
plugin=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
box="bunkialo-plugin-$$"
omabox up "$box" --no-shell --net isolated --size 1280x800@60 --json >/dev/null
cleanup() {
  local result=$?
  if (( result != 0 )); then omabox log -b "$box" run -n 50 >&2 || true; fi
  omabox down "$box" >/dev/null
}
trap cleanup EXIT
home=$(omabox path -b "$box")/home
stage="$home/bunkialo-test"
mkdir -p "$stage/plugins/noel.bunkialo"
cp "$plugin/"*.qml "$plugin/"*.js "$plugin/qmldir" "$stage/plugins/noel.bunkialo/"
cp "$plugin/tests/shell.qml" "$stage/shell.qml"
fake="$stage/bunkialo"
inner=/home/sbx/bunkialo-test  # the same folder as the box sees it
sed -i "s|@BUNKIALO_EXE@|$inner/bunkialo|" "$stage/plugins/noel.bunkialo/Cli.js"
now_ms=$(( $(date +%s) * 1000 ))
recent=$(date -u -d '-1 hour' +%Y-%m-%dT%H:%M:%SZ)
cat > "$stage/snapshot.json" <<JSON
{"generatedAt":$now_ms,"timetable":[{"id":"t:CSE322:1:09:30","courseId":"t:CSE322","courseCode":"CSE322","courseName":"Cloud Computing","dayOfWeek":1,"startTime":"09:30","endTime":"10:25","sessionType":"regular","faculty":"A","room":"AB-211"}],
"notifications":[{"id":"n1","title":"Quiz","body":"Tomorrow","createdAt":"$recent","unread":true}],
"mess":[{"day":0,"meals":[]},{"day":1,"meals":[]}],"errors":{"timetable":null,"mess":null,"notifications":null}}
JSON
# The fake CLI: `desktop` prints the snapshot file; anything else is logged.
cat > "$fake" <<SH
#!/bin/sh
if [ "\$1" = desktop ]; then cat "$inner/snapshot.json"; else echo "\$*" >> "$inner/actions.log"; fi
SH
chmod +x "$fake"
omabox run -b "$box" -d -- sh -c 'mkdir -p "$XDG_RUNTIME_DIR/bunkialo" && printf "%s\n" "{\"state\":\"in\",\"interface\":\"wlan0\",\"kind\":\"wifi\",\"network\":\"Campus\"}" > "$XDG_RUNTIME_DIR/bunkialo/wifix.json" && exec qs -p "$HOME/bunkialo-test"'
ipc() { omabox run -b "$box" -- sh -c 'qs -p "$HOME/bunkialo-test" ipc call bunkialo-fixture "$@"' sh "$@"; }
for attempt in {1..50}; do
  if ipc status > "$stage/status.json" 2>/dev/null && jq -e '.classes == 1' "$stage/status.json" >/dev/null; then break; fi
  sleep 0.1
done
jq -e '.classes == 1 and .notifications == 1 and .mealDays == 2 and .error == "" and .wifixConnected and .wifixNetwork == "Campus"' "$stage/status.json" >/dev/null \
  || { cat "$stage/status.json" >&2; exit 1; }
# A failed notification fetch reports the error and keeps the shown notification.
jq '.notifications = [] | .errors.notifications = "Notifications unavailable (HTTP 503)"' "$stage/snapshot.json" > "$stage/s.tmp" && mv "$stage/s.tmp" "$stage/snapshot.json"
ipc refresh
sleep 0.5
ipc status > "$stage/status.json"
jq -e '.notifications == 1 and .stale and (.error | test("503"))' "$stage/status.json" >/dev/null || { cat "$stage/status.json" >&2; exit 1; }
ipc login
sleep 0.3
grep -qx 'wifix login' "$stage/actions.log" || { echo "login did not reach the CLI" >&2; exit 1; }
echo "Bunkialo plugin check passed: snapshot, mess menu, WiFix status, kept notifications on a failed fetch, and WiFix login through the CLI."
