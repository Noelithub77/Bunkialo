# Adopted file structure

```text
bunkialo2/
  manifest.json
  omarchy-plugin/
    BarWidget.qml
    Service.qml
    BunkialoApi.js
    BunkialoCache.js
    BunkialoPanel.qml
    data/mess-menu.json # generated with pnpm run generate:omarchy-menu
  src/data/mess.ts # editable weekly menu and meal times
  src/data/timetable.ts # published schedules and roll number defaults
  shared/desktop.ts
  src/app/pair/desktop.tsx
  src/services/desktop-pairing.ts
  src/types/desktop.ts
  worker/desktop/timetable.ts
  scripts/setup-omarchy.sh
  tests/unit/desktop-snapshot.test.ts

dotfiles/
  linux/hypr/.config/hypr/bindings.lua
  linux/omarchy/.config/omarchy/shell.json
  linux/omarchy/.config/omarchy/plugins/noel.bunkialo -> bunkialo2/omarchy-plugin
```
