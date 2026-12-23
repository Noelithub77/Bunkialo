import { expect, test } from "vitest";
import { getConnection } from "@/components/wifix/connection-status";

test("internet access away from campus does not offer campus sign-out", () => {
  expect(getConnection({ state: "online", campus: false, problem: null }).action).toBe("check");
  expect(getConnection({ state: "online", campus: true, problem: null }).action).toBe("logout");
});

test("another network's portal cannot offer to send the campus login", () => {
  expect(getConnection({ state: "captive", campus: false, problem: null }).action).toBe("check");
  expect(getConnection({ state: "captive", campus: true, problem: null }).action).toBe("login");
});

test("Wi-Fi left signed out by hand still offers the sign-in", () => {
  expect(getConnection({ state: "captive", campus: true, problem: "signed-out" }).action).toBe("login");
});
