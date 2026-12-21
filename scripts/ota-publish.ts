import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { availableParallelism, homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export interface OtaCliOptions {
  message: string;
  branch: string;
  sourceMaps: boolean;
  clearCache: boolean;
  dryRun: boolean;
  outputJson?: string;
  runtime?: string;
}

// Play builds still served OTAs while a newer build is in review. Each OTA starts from
// `base` (that build's source and dependencies) and applies every src/assets change after
// `jsSince`, the first commit that needs the newer native build.
export const OLDER_RUNTIMES: Record<string, { base: string; jsSince: string }> = {
  "1.5.1": { base: "2ab7fb4", jsSince: "95748f7" },
};

const USAGE = [
  "Usage: pnpm run ota -- --message <text> [options]",
  "",
  "Publishes a fast local Android OTA to the latest Play Store runtime.",
  "",
  "Options:",
  "  -m, --message <text>    Update message (required unless --dry-run)",
  "  --branch <name>         EAS branch (default: production)",
  `  --runtime <version>     Publish to an older Play build instead (${Object.keys(OLDER_RUNTIMES).join(", ")})`,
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
  let runtime: string | undefined;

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
    if (arg === "--runtime") {
      runtime = requireValue(arg, i).trim();
      if (!OLDER_RUNTIMES[runtime]) {
        throw new Error(`No older runtime recipe for "${runtime}"\n\n${USAGE}`);
      }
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
    runtime,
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

const sha256 = (path: string) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

async function latestGroup(projectDir: string, branch: string, runtime: string) {
  const stdout = await runCommand(
    resolveBin(projectDir, "eas"),
    ["update:list", "--branch", branch, "--platform", "android", "--runtime-version", runtime,
      "--limit", "1", "--json", "--non-interactive"],
    { cwd: projectDir, env: process.env, label: "eas update:list" },
  );
  const raw: unknown = JSON.parse(stdout);
  const page = isRecord(raw) ? raw.currentPage : undefined;
  return extractGroupId(page);
}

// Builds an older Play build's project from its own source and lockfile plus later JS.
// It lives in ~/.cache, on the pnpm store's disk (/tmp is tmpfs, so pnpm would download
// everything) and outside the repo, whose Metro config blocks artifacts/ paths.
async function prepareOlderRuntimeProject(repoRoot: string, version: string, workDir: string) {
  const { base, jsSince } = OLDER_RUNTIMES[version];
  const app = join(workDir, "app");
  mkdirSync(app);
  const git = (args: string[], cwd = repoRoot) =>
    runCommand("git", args, { cwd, env: process.env, label: `git ${args[0]}` });
  const head = (await git(["rev-parse", "--short", "HEAD"])).trim();

  const archive = join(workDir, "base.tar");
  await git(["archive", "--output", archive, base]);
  await runCommand("tar", ["-xf", archive, "-C", app], { cwd: workDir, env: process.env });
  const changes = join(workDir, "changes.patch");
  writeFileSync(changes, await git(["diff", "--binary", jsSince, "HEAD", "--", "src", "assets"]));
  await git(["apply", "--whitespace=nowarn", changes], app);

  // Same-version dependency patches follow main; pnpm keys each by its file's SHA-256.
  const lockPath = join(app, "pnpm-lock.yaml");
  let lock = readFileSync(lockPath, "utf8");
  for (const name of readdirSync(join(app, "patches"))) {
    const current = join(repoRoot, "patches", name);
    const target = join(app, "patches", name);
    if (!existsSync(current) || sha256(current) === sha256(target)) continue;
    lock = lock.replaceAll(sha256(target), sha256(current));
    copyFileSync(current, target);
  }
  writeFileSync(lockPath, lock);
  if (existsSync(join(repoRoot, ".env"))) symlinkSync(join(repoRoot, ".env"), join(app, ".env"));

  await runCommand("pnpm", ["install", "--frozen-lockfile"], {
    cwd: app, env: process.env, stream: true, label: "pnpm install",
  });
  // EAS refuses to publish from a directory outside git.
  await git(["init", "-q"], app);
  await git(["add", "-A"], app);
  await git(["-c", "user.name=bunkialo-ota", "-c", "user.email=ota@localhost",
    "commit", "-qm", `${version} OTA: ${base} + src/assets ${jsSince}..${head}`], app);
  return { app, provenance: `${base} + JS since ${jsSince} through ${head}` };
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
  let workDir: string | undefined;
  let projectDir = repoRoot;
  let message = options.message;
  let expectedGroup: string | undefined;

  try {
    if (options.runtime) {
      const cacheDir = join(homedir(), ".cache", "bunkialo-ota");
      mkdirSync(cacheDir, { recursive: true });
      workDir = mkdtempSync(join(cacheDir, `${options.runtime}-`));
      const olderRuntime = resolveLatestRuntime(options.runtime);
      expectedGroup = await latestGroup(repoRoot, options.branch, olderRuntime);
      console.log(`Preparing ${options.runtime} project (latest group ${expectedGroup ?? "none"})`);
      const prepared = await prepareOlderRuntimeProject(repoRoot, options.runtime, workDir);
      projectDir = prepared.app;
      message = `${message} (${prepared.provenance})`;
    }
    const runtime = resolveLatestRuntime(readPackageVersion(projectDir));
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      CI: "1",
      EXPO_NO_TELEMETRY: "1",
      NODE_ENV: "production",
      OTA_RUNTIME_VERSION: runtime,
    };

    const exportStart = performance.now();
    console.log(
      `Exporting android OTA (${maxWorkers} workers) -> ${options.branch} / ${runtime}`,
    );
    await runCommand(
      resolveBin(projectDir, "expo"),
      buildExpoExportArgs({
        outputDir: exportDir,
        clearCache: options.clearCache,
        maxWorkers,
      }),
      { cwd: projectDir, env, stream: true, label: "expo export" },
    );
    const exportElapsed = ((performance.now() - exportStart) / 1000).toFixed(1);
    console.log(`Export finished in ${exportElapsed}s`);

    const easArgs = buildEasUpdateArgs({
      branch: options.branch,
      message,
      inputDir: exportDir,
      sourceMaps: options.sourceMaps,
    });

    let rawOutput: unknown = { dryRun: true, runtime };
    if (options.dryRun) {
      console.log(`[dry-run] OTA_RUNTIME_VERSION=${runtime} eas ${easArgs.join(" ")}`);
    } else {
      if (options.runtime && (await latestGroup(repoRoot, options.branch, runtime)) !== expectedGroup) {
        throw new Error(`Another ${runtime} update was published during this run; rerun to include it`);
      }
      const publishStart = performance.now();
      const stdout = await runCommand(resolveBin(projectDir, "eas"), easArgs, {
        cwd: projectDir,
        env,
        label: `eas update (${runtime})`,
      });
      const publishElapsed = ((performance.now() - publishStart) / 1000).toFixed(1);
      rawOutput = JSON.parse(stdout);
      const groupId = extractGroupId(rawOutput);
      console.log(
        `Published ${runtime} in ${publishElapsed}s${groupId ? ` · group ${groupId}` : ""}`,
      );
    }

    if (options.outputJson) {
      writeFileSync(
        options.outputJson,
        `${JSON.stringify(rawOutput, null, 2)}\n`,
        "utf8",
      );
    }

    const totalElapsed = ((performance.now() - totalStart) / 1000).toFixed(1);
    console.log(`Done in ${totalElapsed}s`);
  } finally {
    rmSync(exportDir, { recursive: true, force: true });
    if (workDir) rmSync(workDir, { recursive: true, force: true });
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
