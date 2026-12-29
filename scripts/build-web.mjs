import { copyFile, cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { stripTypeScriptTypes } from "node:module";
import { injectManifest } from "workbox-build";

const run = (command, args) => {
  const executable = process.platform === "win32" ? `${command}.exe` : command;
  const result = spawnSync(executable, args, { stdio: "inherit" });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed`);
  }
};

run("node", ["scripts/prepare-pdf-preview.mjs"]);
run("pnpm", ["--dir", "bunkialo-landing", "install", "--frozen-lockfile", "--prefer-offline"]);
run("pnpm", ["--dir", "bunkialo-landing", "run", "build"]);
run("pnpm", ["exec", "expo", "export", "--platform", "web", "--output-dir", "dist"]);

// The landing page shares the domain, the logo and the font with the app. It is served at /home, and at / before sign-in.
await cp("bunkialo-landing/dist", "dist", {
  recursive: true,
  filter: (source) => !source.endsWith("/index.html"),
});
await copyFile("bunkialo-landing/dist/index.html", "dist/home.html");

await mkdir("dist/icons", { recursive: true });
await Promise.all([
  copyFile("assets/images/favicon.png", "dist/icons/icon-192.png"),
  copyFile("assets/images/icon.png", "dist/icons/icon-512.png"),
]);

const indexPath = "dist/index.html";
const indexHtml = await readFile(indexPath, "utf8");
const pwaHead = [
  '<meta name="theme-color" content="#ffab00" />',
  '<meta name="apple-mobile-web-app-capable" content="yes" />',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black" />',
  '<link rel="manifest" href="/manifest.webmanifest" />',
  '<link rel="apple-touch-icon" href="/icons/icon-192.png" />',
  '<link rel="preload" href="/fonts/nunito.woff2" as="font" type="font/woff2" crossorigin />',
].join("");
await writeFile(indexPath, indexHtml.replace(/<title[^>]*>[^<]*/, "<title>Bunkialo").replace("</head>", `${pwaHead}</head>`));

const temporaryWorker = "dist/service-worker-source.js";
await writeFile(temporaryWorker, stripTypeScriptTypes(await readFile("service-worker.ts", "utf8")));

await injectManifest({
  globDirectory: "dist",
  globPatterns: ["**/*.{css,html,ico,js,mjs,json,png,svg,wasm,bcmap,pfb,ttf,woff2,webmanifest}"],
  globIgnores: [
    "service-worker-source.js", "service-worker.js",
    // Landing page only.
    "index.html", "home.html", "site/**", "og.png", "upi-qr.svg", "apple-touch-icon.png", "fonts/excalifont.woff2",
  ],
  maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
  injectionPoint: "serviceWorker.__WB_MANIFEST",
  swSrc: temporaryWorker,
  swDest: "dist/service-worker.js",
});

await rm(temporaryWorker, { force: true });
