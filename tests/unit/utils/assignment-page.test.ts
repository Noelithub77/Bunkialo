import { afterEach, describe, expect, it, vi } from "vitest";
import { parseAssignmentDetails } from "../../../src/utils/assignment-page";

const dueAt = (text: string) =>
  parseAssignmentDetails(
    `<div data-region="activity-dates"><div><strong>Due:</strong> ${text}</div></div>`,
    "6606",
    "https://lms.test",
  ).dueAt;

afterEach(() => vi.unstubAllEnvs());

// The Worker runs in UTC and phones usually in IST. New York also has a daylight saving change.
describe.each(["UTC", "Asia/Kolkata", "America/New_York"])("assignment due date on a clock in %s", (zone) => {
  it.each([
    ["an afternoon", "Wednesday, 30 December 2026, 4:30 PM", "2026-12-30T11:00:00Z"],
    ["just after midnight, the day before in UTC", "Friday, 1 January 2027, 12:15 AM", "2026-12-31T18:45:00Z"],
    ["a trailing hint", "Wednesday, 30 December 2026, 4:30 PM (extended)", "2026-12-30T11:00:00Z"],
    ["a 24-hour clock", "Wednesday, 30 December 2026, 16:30", "2026-12-30T11:00:00Z"],
  ])("reads %s as campus time", (_, text, expected) => {
    vi.stubEnv("TZ", zone);
    expect(new Date(2026, 11, 30).getTimezoneOffset()).toBe({ UTC: 0, "Asia/Kolkata": -330, "America/New_York": 300 }[zone]);
    expect(dueAt(text)).toBe(Date.parse(expected));
  });

  it("refuses a day the month does not have", () => {
    vi.stubEnv("TZ", zone);
    expect(dueAt("Wednesday, 31 June 2026, 4:30 PM")).toBeNull();
  });
});
