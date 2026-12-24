import { afterEach, beforeEach, expect, test, vi } from "vitest";

const { requestOnWifi, resolveOnWifi } = vi.hoisted(() => ({ requestOnWifi: vi.fn(), resolveOnWifi: vi.fn() }));
vi.mock("@/services/wifix/native", () => ({
  wifixTransport: {
    requestOnWifi,
    getWifiNetworkState: async () => ({ available: true, validated: true, captivePortal: false }),
    resolveOnWifi,
  },
}));
vi.mock("@/services/auth/lms-auth", () => ({ getCredentials: async () => null }));
vi.mock("@/stores/storage", () => ({ zustandStorage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined } }));

import { check, signOut } from "@/services/wifix/older-builds";
import { useWifixLogStore } from "@/stores/wifix-log-store";

beforeEach(() => {
  vi.useFakeTimers();
  resolveOnWifi.mockResolvedValue({ resolvedAddresses: ["192.0.2.1"] });
});
afterEach(() => vi.useRealTimers());

test("signing out where campus Wi-Fi needs no sign-in is not a failure", async () => {
  // The portal takes the sign-out, and the internet stays open.
  requestOnWifi.mockImplementation(async ({ url }: { url: string }) => ({ status: url.includes("/logout") ? 200 : 204, body: "", setCookies: [] }));
  const signedOut = signOut();
  await vi.runAllTimersAsync();
  expect(await signedOut).toEqual({ state: "online", campus: true, problem: "open" });
  expect(useWifixLogStore.getState().events.map(({ event }) => event)).toEqual(["open"]);
  // The next look keeps saying so, instead of offering the same sign-out again.
  expect((await check()).problem).toBe("open");
});

test("a VPN that keeps apps off Wi-Fi does not make working Wi-Fi look offline", async () => {
  const refused = new Error("Wi-Fi request failed for 8.8.8.8: Binding socket to network 380 failed: EPERM (Operation not permitted)");
  requestOnWifi.mockRejectedValue(refused);
  resolveOnWifi.mockRejectedValue(refused);
  expect(await check()).toEqual({ state: "online", campus: false, problem: "vpn" });
});
