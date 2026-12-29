import { expect, test, vi } from "vitest";
import type { AutopilotSettings, TimetableSlot } from "@/types";
import { buildAutopilotPlan, nextMorning } from "@/utils/autopilot";

vi.mock("@/constants/theme", () => ({ Colors: { dark: {}, light: {} } }));

// 30 December 2026 is a Wednesday.
const at = (time: string, day = 30) => Date.parse(`2026-12-${day}T${time}:00+05:30`);
const slot = (id: string, startTime: string, endTime: string, dayOfWeek: TimetableSlot["dayOfWeek"] = 3): TimetableSlot => ({
  id, courseId: id, courseName: id, dayOfWeek, startTime, endTime, room: "BC-302", sessionType: "regular",
});
const settings: AutopilotSettings = { enabled: true, leadMinutes: 60, vibrateAfterBreaks: true, quietInClass: true, skippedDate: null };
const input = (slots: TimetableSlot[], now = at("20:00", 29)) => ({
  now, slots, classDay: (date: string) => date < "2027-01-01", name: ({ courseName }: TimetableSlot) => courseName,
});
const WEDNESDAY = [
  slot("maths", "09:00", "09:55"), slot("compilers", "10:00", "10:55"), slot("economics", "11:05", "12:00"),
  slot("systems", "12:05", "13:00"), slot("lab", "14:00", "15:55"),
];

test("an exact hour of lunch counts as a long break, and five minutes between classes stays quiet", () => {
  expect(buildAutopilotPlan(input(WEDNESDAY), settings)).toEqual([
    { kind: "wake", at: at("08:00"), start: at("09:00"), title: "maths", detail: "9 am, BC 302" },
    { kind: "quiet", at: at("09:00"), until: at("13:00") },
    { kind: "nudge", at: at("13:50"), start: at("14:00"), title: "lab", detail: "2 pm, BC 302" },
    { kind: "quiet", at: at("14:00"), until: at("15:55") },
  ]);
});

test("a skipped morning keeps the rest of its day", () => {
  const kinds = buildAutopilotPlan(input(WEDNESDAY), { ...settings, skippedDate: "2026-12-30" }).map(({ kind }) => kind);
  expect(kinds).toEqual(["quiet", "nudge", "quiet"]);
});

test("a class inside a longer one never looks like the end of a break", () => {
  const slots = [slot("long", "09:00", "12:00"), slot("inside", "09:30", "10:00"), slot("next", "12:30", "13:00")];
  expect(buildAutopilotPlan(input(slots), settings).filter(({ kind }) => kind === "nudge")).toEqual([]);
});

test("the phone stays quiet when the plan is made in the middle of a class", () => {
  expect(buildAutopilotPlan(input(WEDNESDAY, at("12:30")), settings)[0]).toEqual({ kind: "quiet", at: at("09:00"), until: at("13:00") });
});

test("days without classes never ring, and the next morning looks past them", () => {
  const slots = [slot("friday", "10:00", "10:55", 5), slot("maths", "09:00", "09:55")];
  // Friday 1 January is outside the term here, and so is the Wednesday after it.
  expect(nextMorning(input(slots), 60)).toEqual({ date: "2026-12-30", start: at("09:00") });
  expect(nextMorning(input(slots, at("08:30")), 60)).toBeNull();
  expect(buildAutopilotPlan(input(slots, at("10:00")), settings)).toEqual([]);
});
