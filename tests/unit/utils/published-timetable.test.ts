import { expect, test } from "vitest";
import { pendingPeriods, publishedSlots, resolveTimetable } from "@/utils/published-timetable";
import type { TimetablePreferences } from "@/types";

const slots = (roll: string, settings?: TimetablePreferences) =>
  publishedSlots(resolveTimetable(roll, settings), [], { courses: [], hiddenCourses: {} });

test("roll 23 uses batch four, while the next roll wraps to batch one", () => {
  expect(resolveTimetable(" 2024bcd0023 ")).toMatchObject({ semester: 6, batch: 4 });
  expect(resolveTimetable("2025BCS024")).toMatchObject({ semester: 4, batch: 1 });
  expect(slots("2024BCS023", { batch: 1 })).toContainEqual(expect.objectContaining({
    courseCode: "CSE322", dayOfWeek: 1, startTime: "11:30", endTime: "13:25",
    sessionType: "lab", room: "AA-111",
  }));
});

test("2023 wraps after batch three and respects an existing batch override", () => {
  expect(resolveTimetable("2023BCD023")).toMatchObject({ semester: 8, batch: 3 });
  expect(resolveTimetable("2023BCS024").batch).toBe(1);
  expect(resolveTimetable("2023BCS024", { batch: 2 })).toMatchObject({
    automaticBatch: 1, batch: 2,
  });
  expect(resolveTimetable("2023BEC023").batch).toBe(1);
});

test("first years wrap after batch five in every branch", () => {
  expect(resolveTimetable("2026BCS004")).toMatchObject({ semester: 2, batch: 5 });
  expect(resolveTimetable("2026BCY005").batch).toBe(1);
  expect(slots("2026BMC023")).toContainEqual(expect.objectContaining({
    courseCode: "MAC122", dayOfWeek: 4, startTime: "13:00", room: "BB-201A",
  }));
});

test("batch five picks its artificial intelligence and discrete maths sections separately", () => {
  const roll = "2026BCD004";
  expect(slots(roll).some(({ courseCode }) => courseCode === "CAC121" || courseCode === "MAC121")).toBe(false);
  const chosen = slots(roll, { sections: { cac121: "B3" } });
  expect(chosen.filter(({ courseCode }) => courseCode === "CAC121").map(({ room }) => room)).toEqual(["BC-303", "BC-303", "BC-303"]);
  expect(pendingPeriods(resolveTimetable(roll, { sections: { cac121: "B3" } }), 4).map(({ startTime }) => startTime))
    .toEqual(["10:05", "14:00"]);
});

test("cyber security asks for two batches and keeps the sole page numbered three", () => {
  expect(resolveTimetable("2024BCY023").batch).toBeUndefined();
  expect(resolveTimetable("2025BCY023").batch).toBe(3);
  expect(slots("2024BCY023", { batch: 2 })).toContainEqual(expect.objectContaining({
    dayOfWeek: 3, courseCode: "CBE322", room: "BD418", startTime: "11:30",
  }));
});

test("unknown intakes, unknown branches and incomplete rolls use attendance unless overridden", () => {
  for (const roll of ["2027BCS001", "2025BMC001", "2024BEE003", "2024BCS", "2025BCS001x", ""]) {
    expect(resolveTimetable(roll).source).toBe("attendance");
  }
  expect(slots("2024BEC001", { source: "attendance" })).toEqual([]);
  expect(slots("2027BCS001", { source: "published", semester: 8, branch: "BCY" }))
    .toContainEqual(expect.objectContaining({ courseCode: "CBS422", room: "BD418" }));
});

test("unselected electives stay out of exports and equal course codes retain distinct rooms", () => {
  const roll = "2023BCD003";
  expect(slots(roll, { batch: 3 })).toEqual([]);
  const chosen = slots(roll, { batch: 3, sections: { css423: "B2" } });
  expect(chosen).toHaveLength(4);
  expect(chosen.every((slot) => slot.courseCode === "CSS423" && slot.room === "BC-304")).toBe(true);
  expect(chosen).toContainEqual(expect.objectContaining({
    dayOfWeek: 4, startTime: "15:00", endTime: "16:55", sessionType: "lab",
  }));
});

test("shared sections leave gaps and the missing Tuesday intact", () => {
  const chosen = slots("2025BCY023", { sections: { shared: "B3" } });
  expect(chosen.some((slot) => slot.dayOfWeek === 2)).toBe(false);
  expect(chosen.some((slot) => slot.dayOfWeek === 1 && slot.startTime === "12:05")).toBe(false);
  expect(chosen).toContainEqual(expect.objectContaining({
    dayOfWeek: 1, courseCode: "ICS223", room: "BD-402", startTime: "14:00", endTime: "15:55",
  }));
});

test("one choice clears all of its periods without removing another elective on the same day", () => {
  const roll = "2024BEC023";
  const before = pendingPeriods(resolveTimetable(roll), 2);
  const afternoon = before.find((period) => period.startTime === "15:30");
  expect(afternoon?.courses.get("Advanced Digital Signal Processing")).toEqual([
    { section: "B1", faculty: "Minu & Ram" },
  ]);
  const after = pendingPeriods(resolveTimetable(roll, { sections: { css322: "B3" } }), 2);
  expect(after.map((period) => period.startTime)).toEqual(["15:30"]);
});

test("a manually hidden portal course stays hidden while an auto-dropped old term cannot suppress it", () => {
  const timetable = resolveTimetable("2024BCS023");
  const attendance = [{ courseId: "old", courseCode: "cse 321" }];
  const hidden = { courseId: "old", courseName: "Embedded Systems Design", hiddenAt: 1, semesterKey: null };
  const manual = publishedSlots(timetable, attendance, {
    courses: [], hiddenCourses: { old: { ...hidden, reason: "manual" } },
  });
  expect(manual.some((slot) => slot.courseCode === "CSE321")).toBe(false);
  const otherTerm = publishedSlots(timetable, attendance, {
    courses: [], hiddenCourses: { old: { ...hidden, reason: "auto-semester" } },
  });
  expect(otherTerm.some((slot) => slot.courseCode === "CSE321")).toBe(true);
});

test("machine learning follows the computer science batch even with a stale section choice", () => {
  const normal = slots("2024BCD023", { sections: { css322: "B1" } })
    .filter((slot) => slot.courseCode === "CSS322");
  expect(normal).toHaveLength(3);
  expect(normal.every((slot) => slot.faculty === "Alkha" && slot.room === "AB-211")).toBe(true);
  const changed = slots("2024BCS023", { batch: 2 });
  expect(changed).toContainEqual(expect.objectContaining({
    courseCode: "CSS322", dayOfWeek: 3, room: "AA-103", faculty: "Priyadarshini",
  }));
});
