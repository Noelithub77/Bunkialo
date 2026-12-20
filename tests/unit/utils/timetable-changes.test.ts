import { expect, test } from "vitest";
import type { AttendanceRecord, TimetablePreferences } from "@/types";
import { publishedSlots, resolveTimetable } from "@/utils/published-timetable";
import { decideChange, resolveTimetableChanges } from "@/utils/timetable-changes";

const now = new Date("2027-01-10T12:00:00+05:30");
const wed = "2026-12-23";
const next = "2026-12-30";
const profile = resolveTimetable("2024BCD0023");
const courses = [
  { courseId: "old", courseCode: "CSE321" },
  { courseId: "embedded", courseCode: "cse 321" },
  { courseId: "cloud", courseCode: "CSE322" },
];
const original = publishedSlots(profile, courses, { courses: [], hiddenCourses: {} });

function record(exactDate: string, startTime: string, endTime: string) {
  return { exactDate, startTime, endTime, termId: "even" } satisfies
    Pick<AttendanceRecord, "exactDate" | "startTime" | "endTime" | "termId">;
}

type Row = ReturnType<typeof record>;
const atCloud = (date: string) => record(date, "10:30:00", "11:25:00");
const atEmbedded = (date: string) => record(date, "9:30 AM", "10:25 AM");
const shifted = (date: string) => record(date, "11:30", "12:30");

function review(embedded: Row[], cloud: Row[] = [], preferences: TimetablePreferences = {}) {
  return resolveTimetableChanges(profile, original, [
    { courseId: "embedded", termId: "even", records: embedded },
    { courseId: "cloud", termId: "even", records: cloud },
  ], preferences.changes, now);
}

test("a reciprocal exchange uses the current course, stays opt-in and keeps staff and lab metadata", () => {
  const { slots, reviews } = review([atCloud(wed)], [atEmbedded(wed)]);
  expect(reviews).toHaveLength(1);
  expect(slots).toEqual(original);
  const saved = decideChange({}, reviews[0], "apply");
  const offline = review([], [], saved);
  expect(offline.slots).toContainEqual(expect.objectContaining({
    courseId: "embedded", faculty: "Della", dayOfWeek: 3, startTime: "10:30", endTime: "11:25",
  }));
  expect(offline.slots).toContainEqual(expect.objectContaining({
    courseId: "cloud", faculty: "Mirothali", dayOfWeek: 3, startTime: "09:30", endTime: "10:25",
  }));
  expect(offline.slots).toContainEqual(expect.objectContaining({
    courseId: "embedded", sessionType: "lab", dayOfWeek: 3, startTime: "14:30",
  }));
  const restored = decideChange(saved, offline.reviews[0], "keep");
  expect(review([], [], restored)).toEqual({ slots: original, reviews });
  expect(review([atCloud(next)], [atEmbedded(next)], restored).slots).toEqual(original);
});

test("neither a one-sided entry nor two different weeks establish a swap", () => {
  expect(review([atCloud(wed), atCloud(next)]).reviews).toEqual([]);
  expect(review([atCloud(wed)], [atEmbedded(next)]).reviews).toEqual([]);
  expect(review([atCloud(wed)], [{ ...atEmbedded(wed), termId: "other" }]).reviews).toEqual([]);
});

test("normal attendance in the same or a later week rules out a stale exchange", () => {
  for (const date of [wed, next]) {
    expect(review([atCloud(wed), atEmbedded(date)], [atEmbedded(wed)]).reviews).toEqual([]);
  }
});

test("a repeated move needs distinct completed weeks and keeps the original class length", () => {
  expect(review([shifted(wed), shifted(wed)]).reviews).toEqual([]);
  expect(review([shifted(wed), shifted("2026-12-16"), shifted("2027-01-13")]).reviews).toEqual([]);
  const { reviews } = review([shifted(next), shifted(wed)]);
  expect(reviews).toHaveLength(1);
  expect(reviews[0].moves).toMatchObject([{
    from: { dayOfWeek: 3, startTime: "09:30" },
    to: { dayOfWeek: 3, startTime: "11:30", endTime: "12:25" },
  }]);
  const applied = decideChange({}, reviews[0], "apply");
  const other = resolveTimetable("2024BCS0023");
  expect(resolveTimetableChanges(other, original, [], applied.changes, now)).toEqual({
    slots: original, reviews: [],
  });
});

test("30 minutes of reporting drift is ignored even when repeated, 31 minutes can qualify", () => {
  const twice = (start: string, end: string) => review([wed, next].map((date) => record(date, start, end)));
  expect(twice("09:00", "09:55").reviews).toEqual([]);
  expect(twice("08:59", "09:54").reviews).toHaveLength(1);
  expect(review([record(wed, "10:00", "10:55")], [record(wed, "10:00", "10:55")]).reviews).toEqual([]);
});

test("lunch, undecided electives, partial labs and ambiguous original periods are protected", () => {
  for (const [start, end] of [["13:30", "14:25"], ["16:30", "17:25"], ["15:00", "15:55"]]) {
    expect(review([wed, next].map((date) => record(date, start, end))).reviews).toEqual([]);
  }
  expect(review(["2026-12-24", "2026-12-31"].map((date) => record(date, "14:30", "15:25"))).reviews).toEqual([]);
});

test("declining an old move leaves a later swap reviewable without allowing two moves at once", () => {
  const move = review([shifted(wed), shifted(next)]).reviews[0];
  const kept = decideChange({}, move, "keep");
  const updated = review([atCloud("2027-01-06")], [atEmbedded("2027-01-06")], kept);
  const swap = updated.reviews.find((change) => change.moves.length === 2);
  if (!swap) throw new Error("Missing exchange after an earlier declined move");
  const applied = decideChange(kept, swap, "apply");
  expect(review([], [], applied).reviews).toEqual([swap]);
  expect(review([], [], decideChange(applied, swap, "keep")).reviews).toHaveLength(2);
});
