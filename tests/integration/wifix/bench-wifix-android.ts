/**
 * Tests and times WiFix on a connected phone against the real campus portal, without opening
 * Bunkialo. Wi-Fi and mobile data drop a few times and come back. An emulator with root gets a
 * stand-in for the portal, and so does a phone with `--stand-in`: it joins the laptop's hotspot,
 * which then acts like hostel Wi-Fi. Neither needs campus or sends the real login.
 *
 *   pnpm run test:wifix:android                          everything
 *   pnpm run test:wifix:android signsInAndOut 20         one test, 20 rounds
 *   pnpm run test:wifix:android wholeLogin --stand-in    the full login on a phone, anywhere
 *
 * With more than one device connected, set ANDROID_SERIAL.
 */
import { spawn, spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { loadEnvFromRoot } from "../../helpers/lms-session";
import { emulatorRoute, startFakePortal } from "./fake-portal";
import { startHotspot } from "./laptop-hotspot";

const TEST_APP = "expo.modules.wifixnetwork.test";
/** The same app again. It is the VPN in the tests that need one. */
const VPN_APP = "expo.modules.wifixnetwork.vpn";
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

const realLogin = () => {
  loadEnvFromRoot();
  const { LMS_TEST_USERNAME: username, LMS_TEST_PASSWORD: password } = process.env;
  if (!username || !password) throw new Error("Add LMS_TEST_USERNAME and LMS_TEST_PASSWORD to .env");
  return { username, password };
};

/** Android's shell splits a test's command at every space, so the name goes in hex. */
const joinCommand = ({ ssid, passphrase }: { ssid: string; passphrase: string }) =>
  `cmd wifi connect-network ${Buffer.from(ssid).toString("hex")} wpa2 ${passphrase} -x`;

/**
 * The tests turn off mobile data and break private DNS for a moment. The phone itself puts both
 * back once the test app is gone, so a loose cable cannot leave it offline.
 */
const restoreWithoutCable = (): void => {
  const setting = (name: string) => adb("shell", "settings", "get", "global", name).trim();
  const back = ["private_dns_mode", "private_dns_specifier"].map((name) => {
    const value = setting(name);
    return value === "null" ? `settings delete global ${name}` : `settings put global ${name} ${value}`;
  });
  if (setting("mobile_data") === "1") back.push("svc data enable");
  const script = `sleep 60; n=0; while pidof ${TEST_APP} && [ $n -lt 300 ]; do sleep 2; n=$((n+1)); done; am force-stop ${TEST_APP}; svc wifi enable; ${back.join("; ")}`;
  run("adb", ["shell"], { input: `nohup setsid sh -c '${script}' >/dev/null 2>&1 &\n` });
};

/** Asynchronous, because the stand-in portal answers from this process meanwhile. */
const instrument = (...args: string[]) => new Promise<string>((done, fail) => {
  const test = spawn("adb", ["shell", "am", "instrument", "-w", "-r", ...args, `${TEST_APP}/androidx.test.runner.AndroidJUnitRunner`]);
  let output = "";
  test.stdout.on("data", (bytes) => { output += String(bytes); });
  test.on("error", fail).on("close", () => done(output));
});

const main = async (): Promise<void> => {
  const isEmulator = adb("shell", "getprop", "ro.kernel.qemu").trim() === "1";
  const standIn = process.argv.includes("--stand-in");
  const login = isEmulator || standIn ? { username: "2099bcs0001", password: "made-up" } : realLogin();
  const [test, rounds = "5"] = process.argv.slice(2).filter((arg) => arg !== "--stand-in");

  requireQuietPhone();
  const abi = adb("shell", "getprop", "ro.product.cpu.abi").trim();
  const install = (app: string): void => {
    run("./gradlew", [":wifix-network:assembleDebugAndroidTest", `-PwifixTestApp=${app}`, `-PreactNativeArchitectures=${abi}`, "--build-cache", "-q"], {
      cwd: path.join(root, "android"),
    });
    const apk = readdirSync(apkFolder).find((file) => file.endsWith(".apk"));
    if (!apk) throw new Error(`No test app in ${apkFolder}`);
    adb("install", "-r", "-t", path.join(apkFolder, apk));
  };

  if (isEmulator) adb("root");
  else setLaptopDaemon("pause");
  adb("wait-for-device");
  let hotspot: ReturnType<typeof startHotspot> | null = null;
  let fake: Awaited<ReturnType<typeof startFakePortal>> | null = null;
  try {
    // A phone's own VPN stays on, and the tests go through it.
    if (!/ni\{VPN CONNECTED/.test(adb("shell", "dumpsys", "connectivity"))) {
      install(VPN_APP);
      // Android asks before an app may start a VPN. Some phones refuse this answer, and skip those tests.
      spawnSync("adb", ["shell", "appops", "set", VPN_APP, "ACTIVATE_VPN", "allow"]);
    }
    install(TEST_APP);
    if (!isEmulator) restoreWithoutCable();
    // Last, because the laptop's own internet pauses for a moment with the hotspot.
    if (standIn && !isEmulator) hotspot = startHotspot();
    if (isEmulator || hotspot) fake = await startFakePortal(hotspot?.route ?? emulatorRoute, login);
    const wifi = hotspot && { ssid: hotspot.ssid, join: joinCommand(hotspot) };
    // Over standard input, so the login never shows in a process list.
    run("adb", ["shell", `run-as ${TEST_APP} sh -c 'mkdir -p files && cat > files/login'`], { input: JSON.stringify({ ...login, ...wifi }) });
    if (fake) run("adb", ["shell", `run-as ${TEST_APP} sh -c 'cat > files/authority.pem'`], { input: fake.authority });
    const only = test ? `${TEST_CLASS}#${test}` : TEST_CLASS;
    const output = await instrument("-e", "class", only, "-e", "rounds", rounds);
    printTimes(output);
    for (const [, stack] of output.matchAll(/^INSTRUMENTATION_STATUS: stack=([\s\S]*?)^INSTRUMENTATION_STATUS/gm)) console.error(stack);
    const passed = /^OK \((\d+) tests?\)/m.exec(output);
    if (!passed) throw new Error(`WiFix failed on the phone\n${output.slice(-1500)}`);
    const skipped = [...output.matchAll(/^INSTRUMENTATION_STATUS_CODE: -[34]$/gm)].length;
    console.log(`${Number(passed[1]) - skipped} passed${skipped > 0 ? `, ${skipped} skipped` : ""}`);
  } finally {
    // Takes the login off the phone with it.
    for (const app of [TEST_APP, VPN_APP]) spawnSync("adb", ["uninstall", app]);
    fake?.stop();
    hotspot?.stop();
    if (!isEmulator) setLaptopDaemon("resume");
  }
};

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
