import { expect, test } from "vitest";
import { rewindPages } from "@/components/rewind/pages";
import type { AcademicTermInfo, PortalAttendanceStatus } from "@/types";
import {
  buildRewind, freshlyFinished, isRewindStale, lastFinishedTerm, lateRewindTerm, portalTermFor, rewindNotice, type RewindCourse, type RewindSource,
} from "@/utils/rewind";

const term = (id: AcademicTermInfo["id"], startDate: string, endDate: string): AcademicTermInfo => ({
  id, title: id, shortTitle: id, semesterLabel: id, startDate, endDate, classes: { startsOn: startDate, endsOn: endDate },
});
const odd = term("odd-2026-27", "2026-08-01", "2026-12-13");
const terms = [odd, term("even-2026-27", "2026-12-21", "2027-03-30")];

const course = (name: string, days: [date: string, status: PortalAttendanceStatus, start?: string][]): RewindCourse => ({
  code: name, name, faculty: [`Dr ${name}`],
  total: days.filter(([, status]) => status !== "DUTY_LEAVE").length,
  attended: days.filter(([, status]) => status === "PRESENT").length,
  sessions: days.map(([date, status, start = "09:30"]) => ({ date: `${date}T00:00:00.000Z`, start, end: start.replace(":30", ":59"), status })),
});
const source = (courses: RewindCourse[], trips: RewindSource["trips"] = []): RewindSource => ({ termId: odd.id, fetchedAt: 0, courses, trips });

test("the running semester is never looked back on", () => {
  expect(lastFinishedTerm(terms, "2026-12-28")?.id).toBe("odd-2026-27");
  expect(lastFinishedTerm(terms, "2026-12-12")).toBeUndefined();
  expect(lastFinishedTerm(terms, "2027-03-30")?.id).toBe("even-2026-27");
});

test("the portal's name for a term finds the matching semester", () => {
  const portal = ["2026-27 Even", "2025-26 Odd", "2026-27 Odd"].map((name) => ({ id: name, name, isCurrent: false, startDate: null, endDate: null }));
  expect(portalTermFor(portal, "odd-2026-27")?.id).toBe("2026-27 Odd");
  expect(portalTermFor(portal, "even-2025-26")).toBeUndefined();
});

test("an afternoon class the portal holds as 3:30 am stays after the morning bunk", () => {
  const rewind = buildRewind(source([
    course("Networks", [["2026-08-03", "PRESENT"], ["2026-08-04", "PRESENT"], ["2026-08-05", "ABSENT"], ["2026-08-05", "PRESENT", "03:30"]]),
    course("Maths", [["2026-08-06", "PRESENT"]]),
  ]), odd);
  expect(rewind?.streak).toEqual({ count: 2, from: "2026-08-03", to: "2026-08-04", ended: true });
  expect(rewind?.times).toEqual([{ minute: 570, bunks: 1 }]);
});

test("duty leave is neither a bunk nor attendance", () => {
  const rewind = buildRewind(source([
    course("Networks", [["2026-08-03", "PRESENT"], ["2026-08-04", "DUTY_LEAVE"], ["2026-08-05", "PRESENT"], ["2026-08-06", "PRESENT"], ["2026-08-07", "PRESENT"], ["2026-08-10", "ABSENT"]]),
  ]), odd);
  expect(rewind).toMatchObject({ percent: 80, bunks: 1, months: [{ percent: 80 }], streak: { count: 5 }, dutyMonths: [{ name: "August", count: 1 }] });
  expect(rewind?.days.filter(({ perfect }) => perfect)).toHaveLength(5);
});

test("unused bunks come only from courses still above 80%", () => {
  const held = (name: string, classes: number, bunks: number) => course(name, Array.from({ length: classes }, (_, day): [string, PortalAttendanceStatus] => (
    [`2026-08-${10 + day}`, day < bunks ? "ABSENT" : "PRESENT"]
  )));
  // Networks can miss 3 of 15 and missed 1. Maths missed 4 of 11, more than its 2, and must not cancel that out.
  const rewind = buildRewind(source([held("Networks", 15, 1), held("Maths", 11, 4)]), odd);
  expect(rewind?.spare).toBe(2);
  expect(rewind?.lecturers[0]).toEqual({ name: "Dr Networks", classes: 14 });
});

test("a gap with a skipped class in it is not a wait", () => {
  const days = (between: PortalAttendanceStatus) => buildRewind(source([
    course("Networks", [["2026-08-03", "PRESENT", "09:30"], ["2026-08-03", "PRESENT", "15:30"], ["2026-08-04", "PRESENT"], ["2026-08-05", "PRESENT"], ["2026-08-06", "PRESENT"]]),
    course("Maths", [["2026-08-03", between, "12:30"]]),
  ]), odd)?.wait;
  expect(days("ABSENT")).toBeNull();
  expect(days("DUTY_LEAVE")).toBeNull();
  expect(days("PRESENT")).toEqual({ from: 599, to: 750, date: "2026-08-03" });
});

test("80% opens on the good news, and less ends on the plain number", () => {
  const pagesFor = (attended: number) => {
    const days = Array.from({ length: 10 }, (_, day): [string, PortalAttendanceStatus] => [`2026-08-${10 + day}`, day < attended ? "PRESENT" : "ABSENT"]);
    const rewind = buildRewind(source([course("Networks", days)]), odd);
    return rewind ? rewindPages(rewind) : [];
  };
  expect(pagesFor(8)[0]).toMatchObject({ key: "finish", title: "You made it" });
  expect(pagesFor(9)[0]).toMatchObject({ key: "finish", title: "You made it", note: "10% over the 80% needed" });
  expect(pagesFor(7)[0].key).toBe("classes");
  expect(pagesFor(7).at(-1)).toMatchObject({ key: "finish", title: "70% attendance" });
});

test("79.6% is not rounded up to having made it", () => {
  const bunkedDays = (classes: number, bunks: number): RewindCourse => ({ ...course("Networks", [["2026-08-03", "PRESENT"], ["2026-08-04", "PRESENT"], ["2026-08-05", "PRESENT"], ["2026-08-06", "PRESENT"], ["2026-08-07", "ABSENT"]]), total: classes, attended: classes - bunks });
  const rewind = buildRewind(source([bunkedDays(49, 10)]), odd);
  expect(rewind?.percent).toBe(79.59);
  expect(rewind && rewindPages(rewind)[0].key).toBe("classes");
});

test("a semester with no bunks or leave skips those pages", () => {
  const rewind = buildRewind(source([course("Networks", ["03", "04", "05", "06", "07"].map((day) => [`2026-08-${day}`, "PRESENT"]))]), odd);
  expect(rewind && rewindPages(rewind).map(({ key }) => key)).toEqual(["finish", "classes", "courses", "streak", "days"]);
  expect(buildRewind(source([course("Networks", [["2026-08-03", "PRESENT"]])]), odd)).toBeNull();
});

test("a copy from the last days is read again, and a later one is kept", () => {
  const read = (fetchedAt: string, now: string) => isRewindStale({ ...source([]), fetchedAt: Date.parse(fetchedAt) }, odd, Date.parse(now));
  expect(read("2026-12-13T12:00:00Z", "2026-12-13T18:00:00Z")).toBe(false);
  expect(read("2026-12-13T12:00:00Z", "2026-12-28T12:00:00Z")).toBe(true);
  expect(read("2026-12-28T12:00:00Z", "2027-03-01T12:00:00Z")).toBe(false);
});

test("the offer lasts three weeks and the notice waits for the last evening", () => {
  expect(freshlyFinished(terms, "2026-12-12")).toBeUndefined();
  expect(freshlyFinished(terms, "2027-01-03")?.id).toBe("odd-2026-27");
  expect(freshlyFinished(terms, "2027-01-04")).toBeUndefined();
  expect(rewindNotice(terms, Date.parse("2027-02-01T00:00:00Z"))).toBeNull();
  expect(rewindNotice(terms, Date.parse("2027-03-20T00:00:00Z"))?.date).toBe(Date.parse("2027-03-30T12:30:00Z"));
});

test("a missed notice comes late once, by day, and not after Rewind was opened", () => {
  const late = (now: string, told: (string | null)[] = [null]) => lateRewindTerm(terms, Date.parse(`${now}+05:30`), told)?.id;
  expect(late("2026-12-13T17:59:00")).toBeUndefined();
  expect(late("2026-12-29T08:59:00")).toBeUndefined();
  expect(late("2026-12-29T09:00:00")).toBe("odd-2026-27");
  expect(late("2026-12-29T21:00:00")).toBeUndefined();
  expect(late("2026-12-29T12:00:00", [null, "odd-2026-27"])).toBeUndefined();
  expect(late("2027-01-04T12:00:00")).toBeUndefined();
});
