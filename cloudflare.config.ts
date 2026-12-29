import { bindings, defineConfig, defineWorker, exports } from "cf/config";

import * as entrypoint from "./worker/index.ts" with { type: "cf-worker" };

const worker = defineWorker({
  name: "bunkialo",
  entrypoint,
  compatibilityDate: "2026-08-11",
  compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
  workersDev: true,
  domains: ["bunkialo.allpyq.in"],
  assets: {
    notFoundHandling: "single-page-application",
    // Everything else is a free static file with the headers from public/_headers.
    runWorkerFirst: [
      "/", "/home", "/api/*",
      "/mcp", "/oauth/*", "/.well-known/*", "!/.well-known/assetlinks.json",
    ],
  },
  // Keep the existing class names and SQLite storage.
  exports: {
    UserSession: exports.durableObject({ storage: "sqlite" }),
    DesktopDirectory: exports.durableObject({ storage: "sqlite" }),
    McpStudent: exports.durableObject({ storage: "sqlite" }),
    DailyBudget: exports.durableObject({ storage: "sqlite" }),
  },
});

export default defineConfig({
  worker: {
    ...worker,
    env: {
      ASSETS: bindings.assets(),
      USER_SESSION: bindings.durableObject({
        worker,
        exportName: "UserSession",
      }),
      DESKTOP_DIRECTORY: bindings.durableObject({
        worker,
        exportName: "DesktopDirectory",
      }),
      MCP_STUDENT: bindings.durableObject({
        worker,
        exportName: "McpStudent",
      }),
      MCP_BUDGET: bindings.durableObject({
        worker,
        exportName: "DailyBudget",
      }),
      // The ceiling on what assistants can cost: portal requests a day for all students together.
      MCP_DAILY_REQUESTS: bindings.text("60000"),
      // Stops a looping assistant before anything that is billed besides the request itself. Counted in each
      // Cloudflare location, because this account cannot count across all of them.
      MCP_RATE: bindings.rateLimit({ namespace: "8021", simple: { limit: 120, period: 60 } }),
      // Sign-ins, counted by address. Claude and ChatGPT connect whole classes from a few addresses.
      MCP_SIGN_IN_RATE: bindings.rateLimit({ namespace: "8022", simple: { limit: 600, period: 60 } }),
      // Sign-ins of AI assistants, written by the OAuth library.
      OAUTH_KV: bindings.kv(),
      // Turns PDF, Word and Excel files into text for assistants, which Cloudflare does at no cost.
      AI: bindings.ai({ dev: { remote: true } }),
      ATTENDANCE_PORTAL_URL: bindings.text("https://attendance.iiitkottayam.ac.in"),
      VAPID_ADMIN_CONTACT: bindings.text("mailto:noelmcv7@gmail.com"),
      VAPID_PRIVATE_KEY: bindings.secret(),
      // Locks the saved college logins. Nobody can read it back, not even in the Cloudflare dashboard.
      LOGIN_KEY: bindings.secretsStoreSecret({ storeId: "238a99f437b5456d819fef4e9501b6be", secretName: "bunkialo-login-key" }),
    },
    observability: { enabled: true, logs: { headSamplingRate: 1 } },
  },
});
