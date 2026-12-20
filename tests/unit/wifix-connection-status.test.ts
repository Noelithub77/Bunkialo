import { expect, test } from "vitest";
import { getConnectionStatus } from "@/components/wifix/connection-status";

test("internet access away from campus does not offer campus logout", () => {
  expect(getConnectionStatus("online", false, null).action).toBe("check");
  expect(getConnectionStatus("online", true, null).action).toBe("logout");
});

test("a captive network without the campus portal cannot offer a credentialed login", () => {
  expect(getConnectionStatus("captive", false, null).action).toBe("check");
  expect(getConnectionStatus("captive", true, null).action).toBe("login");
});
