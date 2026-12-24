import { expect, test } from "vitest";
import { getConnection } from "@/components/wifix/connection-status";

test("internet access away from campus does not offer campus sign-out", () => {
  expect(getConnection({ state: "online", campus: false, problem: null }).action).toBe("check");
  expect(getConnection({ state: "online", campus: true, problem: null }).action).toBe("logout");
});

test("Wi-Fi that works without the portal does not offer a sign-out that cannot work", () => {
  expect(getConnection({ state: "online", campus: true, problem: "open" }).action).toBe("check");
});

test("a VPN is only in the way when Wi-Fi waits for a sign-in", () => {
  expect(getConnection({ state: "online", campus: false, problem: "vpn" }).tone).toBe("good");
  expect(getConnection({ state: "captive", campus: false, problem: "vpn" })).toMatchObject({ action: "check", tone: "needs-you" });
});

test("another network's portal cannot offer to send the campus login", () => {
  expect(getConnection({ state: "captive", campus: false, problem: null }).action).toBe("check");
  expect(getConnection({ state: "captive", campus: true, problem: null }).action).toBe("login");
});

test("Wi-Fi left signed out by hand still offers the sign-in", () => {
  expect(getConnection({ state: "captive", campus: true, problem: "signed-out" }).action).toBe("login");
});
