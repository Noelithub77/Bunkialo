# Bunkialo Omarchy Plugin

On Android and web, open Settings → Pair desktop → Copy passwords.
The plugin stores the two portal logins in Secret Service and uses them
directly for desktop requests. Unpair removes the desktop copy. Changing
both passwords invalidates other copies.

The Omarchy plugin is published from this repository. Its root manifest points
to the files in `omarchy-plugin/`, while the dotfiles plugin path is only a
local development link.

The plugin shows current and next classes in the bar, opens with `SUPER+B`,
shows horizontal timetable and mess pages, sends class and newly fetched inbox
alerts, and reads a bundled menu.

[chosen] Edit the menu in `src/data/mess.ts`. Run `pnpm run generate:omarchy-menu`
to regenerate the plugin’s local copy. The plugin can read this file without
a TypeScript runtime or network request. Desktop timetable sync stays separate.
