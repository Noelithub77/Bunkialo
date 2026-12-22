import { expect, test } from "vitest";
import type { AcademicTermInfo, AttendanceStatus } from "@/types";
import { buildRewind, freshlyFinished, rewindNotice, type RewindCourse } from "@/utils/rewind";

const term = (id: AcademicTermInfo["id"], startDate: string, endDate: string): AcademicTermInfo => ({
  id, title: id, shortTitle: id, semesterLabel: id, startDate, endDate, classes: { startsOn: startDate, endsOn: endDate },
});
const terms = [term("odd-2026-27", "2026-08-01", "2026-12-13"), term("even-2026-27", "2026-12-21", "2027-03-30")];

const course = (courseName: string, days: [date: string, status: AttendanceStatus][]): RewindCourse => ({
  courseName, totalSessions: days.length, attended: days.filter(([, status]) => status === "Present").length,
  records: days.map(([exactDate, status]) => ({ exactDate, status, startTime: "09:00" })),
});
const odd = [
  course("Networks", [["2026-08-03", "Present"], ["2026-08-05", "Present"], ["2026-08-10", "Absent"], ["2026-08-17", "Absent"]]),
  course("Maths", [["2026-08-04", "Present"], ["2026-08-06", "Absent"], ["2026-08-11", "Present"], ["2026-08-12", "Unknown"]]),
];

test("streaks run across courses in date order, and unmarked classes are left out", () => {
  expect(buildRewind(odd, terms, "2026-12-22")).toMatchObject({
    finished: true, classes: 7, bunks: 3, streak: 3, weekdays: [2, 0, 0, 1, 0, 0], mostBunked: { name: "Networks", count: 2 },
  });
});

test("a finished semester wins over the running one, which still shows when it is alone", () => {
  const even = course("Physics", ["04", "05", "06", "07", "08"].map((day) => [`2027-01-${day}`, "Present"]));
  expect(buildRewind([...odd, even], terms, "2027-01-09")?.term.id).toBe("odd-2026-27");
  expect(buildRewind([even], terms, "2027-01-09")).toMatchObject({ finished: false, streak: 5, mostBunked: null });
  expect(buildRewind([course("Physics", [["2027-01-04", "Present"]])], terms, "2027-01-09")).toBeNull();
});

test("the offer lasts three weeks and the notice waits for the last evening", () => {
  expect(freshlyFinished(terms, "2026-12-12")).toBeUndefined();
  expect(freshlyFinished(terms, "2027-01-03")?.id).toBe("odd-2026-27");
  expect(freshlyFinished(terms, "2027-01-04")).toBeUndefined();
  expect(rewindNotice(terms, Date.parse("2027-02-01T00:00:00Z"))).toBeNull();
  expect(rewindNotice(terms, Date.parse("2027-03-20T00:00:00Z"))?.date).toBe(Date.parse("2027-03-30T12:30:00Z"));
});
