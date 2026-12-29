import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export interface OtaCliOptions {
  message: string;
  branch: string;
  sourceMaps: boolean;
  clearCache: boolean;
  dryRun: boolean;
  outputJson?: string;
  also: string[];
}

/** Older Play builds whose native code still runs the current JavaScript. Remove one when a change needs newer native code. */
export const COMPATIBLE_VERSIONS: readonly string[] = ["2.0.0", "2.1.1"];

const USAGE = [
  "Usage: pnpm run ota -- --message <text> [options]",
  "",
  "Publishes a fast local Android OTA to the latest Play Store runtime.",
  "",
  "Options:",
  "  -m, --message <text>    Update message (required unless --dry-run)",
  "  --branch <name>         EAS branch (default: production)",
  `  --also <version>        Send the same export to an older build too (${COMPATIBLE_VERSIONS.join(", ")})`,
  "  --source-maps           Upload Hermes source maps to EAS",
  "  --clear-cache           Clear Metro bundler cache before exporting",
  "  --output-json <path>    Write EAS JSON output to file",
  "  --dry-run               Export without publishing to EAS",
  "  -h, --help              Show this help",
].join("\n");

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function resolveLatestRuntime(packageVersion: string): string {
  return `${packageVersion}-sdk58-widgets-pdf-v1`;
}

export function parseOtaArgs(argv: readonly string[]): OtaCliOptions | "help" {
  let message = "";
  let branch = "production";
  let sourceMaps = false;
  let clearCache = false;
  let dryRun = false;
  let outputJson: string | undefined;
  const also: string[] = [];

  const requireValue = (flag: string, index: number): string => {
    const value = argv[index + 1];
    if (!value || value.startsWith("-")) {
      throw new Error(`Missing value for ${flag}\n\n${USAGE}`);
    }
    return value;
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--") continue;
    if (arg === "-h" || arg === "--help") return "help";
    if (arg === "-m" || arg === "--message") {
      message = requireValue(arg, i).trim();
      i++;
      continue;
    }
    if (arg === "--branch") {
      branch = requireValue(arg, i).trim();
      i++;
      continue;
    }
    if (arg === "--output-json") {
      outputJson = requireValue(arg, i).trim();
      i++;
      continue;
    }
    if (arg === "--also") {
      const version = requireValue(arg, i).trim();
      if (!COMPATIBLE_VERSIONS.includes(version)) {
        throw new Error(`Build ${version} cannot run this update\n\n${USAGE}`);
      }
      also.push(version);
      i++;
      continue;
    }
    if (arg === "--source-maps") {
      sourceMaps = true;
      continue;
    }
    if (arg === "--clear-cache") {
      clearCache = true;
      continue;
    }
    if (arg === "--dry-run") {
      dryRun = true;
      continue;
    }
    throw new Error(`Unknown option "${arg}"\n\n${USAGE}`);
  }

  if (!message) {
    if (dryRun) {
      message = "dry-run";
    } else {
      throw new Error(`--message is required\n\n${USAGE}`);
    }
  }

  return {
    message,
    branch,
    sourceMaps,
    clearCache,
    dryRun,
    outputJson,
    also,
  };
}

export function buildExpoExportArgs(options: {
  outputDir: string;
  clearCache: boolean;
  maxWorkers: number;
}): string[] {
  // --source-maps makes hermesc strip debug info out of the .hbc (~1.7MB smaller upload
  // and download) with no export time penalty; EAS only uploads .map with --upload-source-maps.
  const args = [
    "export",
    "--platform",
    "android",
    "--output-dir",
    options.outputDir,
    "--source-maps",
    "--dump-assetmap",
    "--max-workers",
    String(options.maxWorkers),
  ];
  if (options.clearCache) {
    args.push("--clear");
  }
  return args;
}

export function buildEasUpdateArgs(options: {
  branch: string;
  message: string;
  inputDir: string;
  sourceMaps: boolean;
}): string[] {
  const args = [
    "update",
    "--branch",
    options.branch,
    "--platform",
    "android",
    "--message",
    options.message,
    "--skip-bundler",
    "--input-dir",
    options.inputDir,
    "--non-interactive",
    "--json",
  ];
  if (options.sourceMaps) {
    args.push("--upload-source-maps");
  }
  return args;
}

function readPackageVersion(repoRoot: string): string {
  const pkgRaw: unknown = JSON.parse(
    readFileSync(join(repoRoot, "package.json"), "utf8"),
  );
  if (!isRecord(pkgRaw) || typeof pkgRaw.version !== "string" || !pkgRaw.version.trim()) {
    throw new Error("package.json version is missing or invalid");
  }
  return pkgRaw.version.trim();
}

function resolveBin(projectDir: string, binName: string): string {
  const localBin = join(
    projectDir,
    "node_modules",
    ".bin",
    process.platform === "win32" ? `${binName}.cmd` : binName,
  );
  return existsSync(localBin) ? localBin : binName;
}

function runCommand(
  cmd: string,
  args: readonly string[],
  options: {
    cwd: string;
    env: NodeJS.ProcessEnv;
    stream?: boolean;
    label?: string;
  },
): Promise<string> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(cmd, [...args], {
      cwd: options.cwd,
      env: options.env,
      shell: process.platform === "win32",
      stdio: options.stream
        ? ["ignore", "inherit", "inherit"]
        : ["ignore", "pipe", "pipe"],
    });
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    if (!options.stream) {
      child.stdout?.on("data", (chunk: Buffer) => stdoutChunks.push(chunk));
      child.stderr?.on("data", (chunk: Buffer) => stderrChunks.push(chunk));
    }
    child.on("error", (err) => {
      reject(new Error(`${options.label ?? cmd} failed to start: ${err.message}`));
    });
    child.on("close", (code, signal) => {
      const stdout = Buffer.concat(stdoutChunks).toString("utf8");
      const stderr = Buffer.concat(stderrChunks).toString("utf8");
      if (code !== 0) {
        const detail = [stderr.trim(), stdout.trim()].filter(Boolean).join("\n");
        reject(
          new Error(
            `${options.label ?? `${cmd} ${args[0] ?? ""}`} failed (exit ${code ?? signal ?? "unknown"})${detail ? `:\n${detail}` : ""}`,
          ),
        );
        return;
      }
      resolvePromise(stdout);
    });
  });
}

function extractGroupId(raw: unknown): string | undefined {
  if (Array.isArray(raw) && raw.length > 0 && isRecord(raw[0])) {
    const group = raw[0].group;
    if (typeof group === "string") return group;
  }
  if (isRecord(raw) && typeof raw.group === "string") {
    return raw.group;
  }
  return undefined;
}

export async function runOtaPublish(argv: readonly string[]): Promise<void> {
  const options = parseOtaArgs(argv);
  if (options === "help") {
    console.log(USAGE);
    return;
  }

  const totalStart = performance.now();
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const maxWorkers = Math.max(4, availableParallelism());
  const exportDir = mkdtempSync(join(tmpdir(), "bunkialo-ota-"));

  try {
    const runtimes = [readPackageVersion(repoRoot), ...options.also].map(resolveLatestRuntime);
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      CI: "1",
      EXPO_NO_TELEMETRY: "1",
      NODE_ENV: "production",
      OTA_RUNTIME_VERSION: runtimes[0],
    };

    const exportStart = performance.now();
    console.log(
      `Exporting android OTA (${maxWorkers} workers) -> ${options.branch} / ${runtimes.join(", ")}`,
    );
    await runCommand(
      resolveBin(repoRoot, "expo"),
      buildExpoExportArgs({
        outputDir: exportDir,
        clearCache: options.clearCache,
        maxWorkers,
      }),
      { cwd: repoRoot, env, stream: true, label: "expo export" },
    );
    const exportElapsed = ((performance.now() - exportStart) / 1000).toFixed(1);
    console.log(`Export finished in ${exportElapsed}s`);

    const easArgs = buildEasUpdateArgs({
      branch: options.branch,
      message: options.message,
      inputDir: exportDir,
      sourceMaps: options.sourceMaps,
    });

    const results: unknown[] = [];
    for (const runtime of runtimes) {
      if (options.dryRun) {
        console.log(`[dry-run] OTA_RUNTIME_VERSION=${runtime} eas ${easArgs.join(" ")}`);
        results.push({ dryRun: true, runtime });
        continue;
      }
      const publishStart = performance.now();
      const stdout = await runCommand(resolveBin(repoRoot, "eas"), easArgs, {
        cwd: repoRoot,
        // EAS reads the runtime from the app config, not from the export.
        env: { ...env, OTA_RUNTIME_VERSION: runtime },
        label: `eas update (${runtime})`,
      });
      const publishElapsed = ((performance.now() - publishStart) / 1000).toFixed(1);
      const rawOutput: unknown = JSON.parse(stdout);
      results.push(rawOutput);
      const groupId = extractGroupId(rawOutput);
      console.log(
        `Published ${runtime} in ${publishElapsed}s${groupId ? ` · group ${groupId}` : ""}`,
      );
    }

    if (options.outputJson) {
      writeFileSync(
        options.outputJson,
        `${JSON.stringify(results.length === 1 ? results[0] : results, null, 2)}\n`,
        "utf8",
      );
    }

    const totalElapsed = ((performance.now() - totalStart) / 1000).toFixed(1);
    console.log(`Done in ${totalElapsed}s`);
  } finally {
    rmSync(exportDir, { recursive: true, force: true });
  }
}

const isMain =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));

if (isMain) {
  runOtaPublish(process.argv.slice(2)).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`OTA publish failed: ${message}`);
    process.exitCode = 1;
  });
}
