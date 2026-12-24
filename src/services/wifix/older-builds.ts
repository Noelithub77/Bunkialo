/**
 * WiFix for 2.0.0 and earlier, whose native module only carries requests. Delete this file with
 * the runtime of those builds.
 *
 * Their release builds block plain `http://`, so the portal's own redirect stays invisible. A
 * secure answer from the internet proves the Wi-Fi works, and a portal cannot fake it. Without
 * one, Wi-Fi that knows the campus portal needs a sign-in.
 */
import { getCredentials } from "@/services/auth/lms-auth";
import { useWifixLogStore } from "@/stores/wifix-log-store";
import type { WifixEvent, WifixState, WifixStatus, WifixTrigger } from "@/types";
import { getAttr, parseHtml, querySelector } from "@/utils/html-parser";
import { wifixTransport } from "./native";

const HOST = "auth.iiitkottayam.ac.in";
const PORTAL = `https://${HOST}:1442`;
// An address, because these builds cannot name the server they ask for.
const INTERNET = "https://8.8.8.8/generate_204";

const status = (state: WifixState, campus: boolean, problem: WifixStatus["problem"] = null): WifixStatus => ({ state, campus, problem });
const record = (event: Omit<WifixEvent, "at">) => useWifixLogStore.getState().add([{ at: Date.now(), ...event }]);
const describe = (error: unknown) => (error instanceof Error ? error.message : "Unknown error");

// What this run of the app knows about the Wi-Fi it is on.
let signedInHere = false;
let openHere = false;

const wait = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });

const request = (url: string, options: { body?: string; cookie?: string; timeoutMs?: number } = {}) => {
  if (!wifixTransport) throw new Error("WiFix is not in this build");
  return wifixTransport.requestOnWifi({
    url,
    method: options.body === undefined ? "GET" : "POST",
    headers: {
      ...(options.body === undefined ? {} : { "Content-Type": "application/x-www-form-urlencoded" }),
      ...(options.cookie ? { Cookie: options.cookie } : {}),
    },
    body: options.body,
    timeoutMs: options.timeoutMs ?? 5000,
  });
};

const signInForm = (html: string) => {
  const page = parseHtml(html);
  const value = (name: string) => getAttr(querySelector(page, `input[name="${name}"]`), "value");
  const magic = value("magic");
  return magic ? { magic, "4Tredir": value("4Tredir") ?? "" } : null;
};

export const check = async (): Promise<WifixStatus> => {
  if (!wifixTransport) return status("no-wifi", false);
  const wifi = await wifixTransport.getWifiNetworkState();
  if (!wifi.available) return status("no-wifi", false);
  const [internet, portal] = await Promise.allSettled([request(INTERNET), wifixTransport.resolveOnWifi(HOST)]);
  const campus = portal.status === "fulfilled" && portal.value.resolvedAddresses.length > 0;
  if (internet.status === "fulfilled" && internet.value.status === 204) return status("online", campus, openHere && campus ? "open" : null);
  openHere = false;
  // A VPN keeps apps off Wi-Fi, so only Android can tell how it is.
  if (internet.status === "rejected" && /EPERM|not permitted/i.test(describe(internet.reason))) {
    return status(wifi.captivePortal ? "captive" : wifi.validated ? "online" : "offline", false, "vpn");
  }
  return status(campus || wifi.captivePortal ? "captive" : "offline", campus);
};

export const signIn = async (by: WifixTrigger): Promise<WifixStatus> => {
  const before = await check();
  if (before.state !== "captive" || !before.campus) return before;
  const credentials = await getCredentials();
  if (!credentials) return { ...before, problem: "no-account" };
  try {
    const page = await request(`${PORTAL}/login?0330598d1f22608a`);
    const form = signInForm(page.body);
    if (!form) throw new Error("The sign-in page has no form");
    const answer = await request(`${PORTAL}/`, {
      body: new URLSearchParams({ ...form, ...credentials }).toString(),
      cookie: page.setCookies.map((cookie) => cookie.split(";", 1)[0]).join("; "),
      // The portal takes about 7 seconds to refuse a password, and says 200 either way.
      timeoutMs: 20000,
    });
    if (signInForm(answer.body)) {
      record({ event: "refused", by });
      return { ...before, problem: "rejected" };
    }
    if (!answer.body.includes("/keepalive?")) throw new Error(`Unexpected answer to the sign-in, HTTP ${answer.status}`);
  } catch (error) {
    record({ event: "sign-in-failed", by, detail: describe(error) });
    return { ...before, problem: "unreachable" };
  }
  let after = await check();
  for (const ms of [500, 1000, 2000]) {
    if (after.state === "online") break;
    await wait(ms);
    after = await check();
  }
  if (after.state === "online") {
    signedInHere = true;
    record({ event: "signed-in", by });
    return after;
  }
  record({ event: "signed-in-offline", by });
  return status("offline", true);
};

export const signOut = async (): Promise<WifixStatus> => {
  const before = await check();
  if (before.state !== "online" || !before.campus) return before;
  try {
    await request(`${PORTAL}/logout?0307020009020400`);
  } catch (error) {
    record({ event: "sign-out-failed", detail: describe(error) });
    return { ...before, problem: "unreachable" };
  }
  let after = await check();
  if (after.state === "online") {
    await wait(1000);
    after = await check();
  }
  if (after.state === "online" && !signedInHere) {
    openHere = true;
    record({ event: "open" });
    return { ...after, problem: "open" };
  }
  if (after.state !== "online") signedInHere = false;
  record({ event: after.state === "online" ? "still-signed-in" : "signed-out" });
  return after;
};
