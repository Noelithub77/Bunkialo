/**
 * Tests and times WiFix on a connected phone against the real campus portal, without opening
 * Bunkialo. Wi-Fi and mobile data drop a few times and come back.
 *
 *   pnpm run test:wifix:android                          everything
 *   pnpm run test:wifix:android signsInAndOut 20         one test, 20 rounds
 *
 * With more than one device connected, set ANDROID_SERIAL.
 */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { loadEnvFromRoot } from "../../helpers/lms-session";

const TEST_APP = "expo.modules.wifixnetwork.test";
const TEST_CLASS = "expo.modules.wifixnetwork.PortalOnPhoneTest";
const root = path.resolve(import.meta.dirname, "../../..");
const apkFolder = path.join(root, "modules/wifix-network/android/build/outputs/apk/androidTest/debug");

const run = (command: string, args: string[], options: { input?: string; cwd?: string } = {}): string => {
  const result = spawnSync(command, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} ${args[0]} failed\n${result.stdout.slice(-2000)}${result.stderr.slice(-2000)}`);
  return result.stdout;
};
const adb = (...args: string[]) => run("adb", args);

/** The laptop signs in through a USB tether too, and that signs the phone in as well. */
const setLaptopDaemon = (action: "pause" | "resume") => spawnSync("bunkialo", ["wifix", action]);

const requireQuietPhone = (): void => {
  const disabled = adb("shell", "pm", "list", "packages", "-d").split(/\s+/);
  const watching = adb("shell", "dumpsys", "connectivity").matchAll(
    /^\s+uid\/pid.*LISTEN.*CAPTIVE_PORTAL.*RequestorPkg: (\S*bunkialo\S*)/gim,
  );
  if ([...watching].some(([, app]) => !disabled.includes(`package:${app}`))) {
    throw new Error("Bunkialo on this phone would sign in too. Turn off Auto reconnect in WiFix first.");
  }
};

const printTimes = (output: string): void => {
  const times = new Map<string, number[]>();
  for (const [, ms, name] of output.matchAll(/^INSTRUMENTATION_STATUS: took=(\d+) (.+)$/gm)) {
    if (ms && name) times.set(name.trim(), [...(times.get(name.trim()) ?? []), Number(ms)]);
  }
  console.table(
    [...times].map(([step, all]) => {
      const sorted = [...all].sort((a, b) => a - b);
      return { step, "median ms": sorted[Math.floor(sorted.length / 2)], "slowest ms": sorted.at(-1), rounds: all.length };
    }),
  );
};

const main = (): void => {
  loadEnvFromRoot();
  const { LMS_TEST_USERNAME: username, LMS_TEST_PASSWORD: password } = process.env;
  if (!username || !password) throw new Error("Add LMS_TEST_USERNAME and LMS_TEST_PASSWORD to .env");
  const [test, rounds = "5"] = process.argv.slice(2);

  requireQuietPhone();
  const abi = adb("shell", "getprop", "ro.product.cpu.abi").trim();
  run("./gradlew", [":wifix-network:assembleDebugAndroidTest", `-PreactNativeArchitectures=${abi}`, "--build-cache", "-q"], {
    cwd: path.join(root, "android"),
  });
  const apk = readdirSync(apkFolder).find((file) => file.endsWith(".apk"));
  if (!apk) throw new Error(`No test app in ${apkFolder}`);

  setLaptopDaemon("pause");
  try {
    adb("install", "-r", "-t", path.join(apkFolder, apk));
    // Over standard input, so the login never shows in a process list.
    run("adb", ["shell", `run-as ${TEST_APP} sh -c 'mkdir -p files && cat > files/login'`], {
      input: JSON.stringify({ username, password }),
    });
    const only = test ? `${TEST_CLASS}#${test}` : TEST_CLASS;
    const output = adb("shell", "am", "instrument", "-w", "-r", "-e", "class", only, "-e", "rounds", rounds, `${TEST_APP}/androidx.test.runner.AndroidJUnitRunner`);
    printTimes(output);
    for (const [, stack] of output.matchAll(/^INSTRUMENTATION_STATUS: stack=([\s\S]*?)^INSTRUMENTATION_STATUS/gm)) console.error(stack);
    const passed = /^OK \((\d+) tests?\)/m.exec(output);
    if (!passed) throw new Error(`WiFix failed on the phone\n${output.slice(-1500)}`);
    console.log(`${passed[1]} passed`);
  } finally {
    // Takes the login off the phone with it.
    spawnSync("adb", ["uninstall", TEST_APP]);
    setLaptopDaemon("resume");
  }
};

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
