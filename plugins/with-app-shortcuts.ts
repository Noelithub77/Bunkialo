import type { AndroidManifest, ConfigPlugin } from "expo/config-plugins";

const { AndroidConfig, withAndroidManifest, withDangerousMod }: typeof import("expo/config-plugins") = require("expo/config-plugins");
const fs: typeof import("node:fs/promises") = require("node:fs/promises");
const path: typeof import("node:path") = require("node:path");

type Application = NonNullable<AndroidManifest["manifest"]["application"]>[number];
type MainActivity = NonNullable<Application["activity"]>[number] & Pick<Application, "meta-data">;

// Material icons on a 24 by 24 grid.
const SHORTCUTS = [
  {
    route: "timetable", label: "Timetable",
    icon: "M19,4h-1V2h-2v2H8V2H6v2H5C3.89,4 3.01,4.9 3.01,6L3,20c0,1.1 0.89,2 2,2h14c1.1,0 2,-0.9 2,-2V6C21,4.9 20.1,4 19,4zM19,20H5V10h14V20zM19,8H5V6h14V8zM12,13h5v5h-5V13z",
  },
  {
    route: "mess", label: "Mess menu",
    icon: "M11,9H9V2H7v7H5V2H3v7c0,2.12 1.66,3.84 3.75,3.97V22h2.5v-9.03C11.34,12.84 13,11.12 13,9V2h-2V9zM16,6v8h2.5v8H21V2C18.24,2 16,4.24 16,6z",
  },
  {
    route: "campus-map", label: "Campus map",
    icon: "M12,2C8.13,2 5,5.13 5,9c0,5.25 7,13 7,13s7,-7.75 7,-13C19,5.13 15.87,2 12,2zM12,11.5c-1.38,0 -2.5,-1.12 -2.5,-2.5s1.12,-2.5 2.5,-2.5s2.5,1.12 2.5,2.5S13.38,11.5 12,11.5z",
  },
];

const ANDROID = 'xmlns:android="http://schemas.android.com/apk/res/android"';
const resourceName = (route: string) => `shortcut_${route.replace("-", "_")}`;

const iconXml = (icon: string) => `<vector ${ANDROID} android:width="48dp" android:height="48dp" android:viewportWidth="48" android:viewportHeight="48">
  <path android:fillColor="#FFAB00" android:pathData="M24,2a22,22 0,1 0,0.01 0z"/>
  <group android:translateX="12" android:translateY="12"><path android:fillColor="#241700" android:pathData="${icon}"/></group>
</vector>`;

/** Adds the pages that open from a long press on the app icon. */
const withAppShortcuts: ConfigPlugin = (config) => {
  const linked = withAndroidManifest(config, (config) => {
    const activity: MainActivity = AndroidConfig.Manifest.getMainActivityOrThrow(config.modResults);
    activity["meta-data"] = [
      ...(activity["meta-data"] ?? []).filter((entry) => entry.$["android:name"] !== "android.app.shortcuts"),
      { $: { "android:name": "android.app.shortcuts", "android:resource": "@xml/shortcuts" } },
    ];
    return config;
  });
  return withDangerousMod(linked, ["android", async (config) => {
    const packageName = config.android?.package;
    if (!packageName) throw new Error("Android package missing");
    const resources = path.join(config.modRequest.platformProjectRoot, "app/src/main/res");
    for (const folder of ["xml", "drawable", "values"]) await fs.mkdir(path.join(resources, folder), { recursive: true });
    await fs.writeFile(path.join(resources, "values/shortcuts.xml"),
      `<resources>${SHORTCUTS.map(({ route, label }) => `<string name="${resourceName(route)}">${label}</string>`).join("")}</resources>`);
    await fs.writeFile(path.join(resources, "xml/shortcuts.xml"), `<shortcuts ${ANDROID}>
${SHORTCUTS.map(({ route }) => `  <shortcut android:shortcutId="${route}" android:enabled="true" android:icon="@drawable/${resourceName(route)}" android:shortcutShortLabel="@string/${resourceName(route)}">
    <intent android:action="android.intent.action.VIEW" android:data="bunkialo://${route}" android:targetPackage="${packageName}" android:targetClass="${packageName}.MainActivity"/>
  </shortcut>`).join("\n")}
</shortcuts>`);
    for (const { route, icon } of SHORTCUTS) {
      await fs.writeFile(path.join(resources, `drawable/${resourceName(route)}.xml`), iconXml(icon));
    }
    return config;
  }]);
};

module.exports = withAppShortcuts;
