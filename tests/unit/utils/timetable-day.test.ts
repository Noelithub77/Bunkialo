import { expect, test } from "vitest";
import { publishedSlots, resolveTimetable } from "@/utils/published-timetable";
import { dayPeriods } from "@/utils/timetable-day";

test("two equal gaps on Wednesday distinguish the semester 6 lunch from the earlier break", () => {
  const timetable = resolveTimetable("2024BCD0023");
  const slots = publishedSlots(timetable, [], { courses: [], hiddenCourses: {} });
  const dividers = dayPeriods(slots, timetable, 3).flatMap(({ slot }) =>
    "divider" in slot ? [[slot.divider, slot.startTime, slot.endTime]] : [],
  );
  expect(dividers).toEqual([
    ["break", "11:25", "12:30"],
    ["lunch", "13:25", "14:30"],
  ]);
});

test("a free period before lunch stays separate when a class is hidden", () => {
  const timetable = resolveTimetable("2024BCD0023");
  const slots = publishedSlots(timetable, [], { courses: [], hiddenCourses: {} })
    .filter((slot) => slot.courseCode !== "CSS322");
  const dividers = dayPeriods(slots, timetable, 3).flatMap(({ slot }) =>
    "divider" in slot ? [[slot.divider, slot.startTime, slot.endTime]] : [],
  );
  expect(dividers).toEqual([
    ["break", "11:25", "13:25"],
    ["lunch", "13:25", "14:30"],
  ]);
});

test("a published lunch appears with pending choices but never fills an empty day", () => {
  const electives = resolveTimetable("2023BCS003");
  const days = dayPeriods([], electives, 1);
  expect(days[0].slot).toMatchObject({ divider: "lunch", startTime: "14:00", endTime: "15:00" });
  expect(dayPeriods([], resolveTimetable("2025BCY023"), 2)).toEqual([]);
});

test("an attendance-only gap remains an ordinary break for a known semester", () => {
  const attendance = resolveTimetable("2024BCD0023", { source: "attendance" });
  const slots = publishedSlots(resolveTimetable("2024BCD0023"), [], { courses: [], hiddenCourses: {} });
  const rows = dayPeriods(slots, attendance, 3);
  expect(rows.some(({ slot }) => "divider" in slot && slot.divider === "lunch")).toBe(false);
});
