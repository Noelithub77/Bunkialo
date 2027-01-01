import { expect, test } from "vitest";
import { leavePageSchema } from "@/services/attendance/leave-schemas";
import type { AcademicEvent, AcademicTermInfo, DayOfWeek, LeaveRequest, LeaveStatus, TimetableSlot } from "@/types";
import {
  courseInitials, currentLeaves, draftProblem, leaveCalendar, leaveDates, leaveState, missedClasses, mobileNumber, nextWeekend, repeatTrip,
  weekendTomorrow,
} from "@/utils/leave";
import { dragEdge, edgeAt, hoursFor, minuteAt } from "@/utils/leave-slider";

const slot = (dayOfWeek: DayOfWeek, startTime: string, endTime: string): TimetableSlot => ({
  id: `${dayOfWeek}-${startTime}`, courseId: "1", courseName: "Networks", sessionType: "regular", dayOfWeek, startTime, endTime,
});
const terms: AcademicTermInfo[] = [{
  id: "even-2026-27", title: "", shortTitle: "", semesterLabel: "", startDate: "2026-12-14", endDate: "2027-06-07",
  classes: { startsOn: "2026-12-21", endsOn: "2027-03-30" },
}];
const holiday = (date: string): AcademicEvent => ({ id: date, title: "", date, category: "holiday", termId: "even-2026-27" });
const slots = [slot(1, "09:00", "10:00"), slot(4, "09:00", "10:00"), slot(5, "09:00", "10:00"), slot(5, "15:00", "16:30")];
// 25 December 2026 and 8 January 2027 are Fridays.
const calendar = leaveCalendar(slots, terms, [holiday("2026-12-25")]);
const at = (date: string, time: string) => new Date(`${date}T${time}:00`).getTime();
const clock = (time: number) => new Date(time).toLocaleString("sv").slice(0, 16);

const request = (status: LeaveStatus, change: Partial<LeaveRequest> = {}): LeaveRequest => ({
  id: status, advisorOnly: false, fromDate: "2027-01-09", toDate: "2027-01-10",
  exitAt: new Date(at("2027-01-08", "17:30")).toISOString(), returnAt: new Date(at("2027-01-10", "21:00")).toISOString(),
  workingDays: 0, reason: "Going home", destination: "Home", phone: "9876543210", status, submittedAt: "2027-01-05T10:00:00.000Z",
  reviews: {
    advisor: { at: null, comment: null }, warden: { at: null, comment: null }, hod: { at: null, comment: null }, dean: { at: null, comment: null },
  },
  exitedAt: null, returnedAt: null, ...change,
});

test("the next weekend starts after the last class and grows over a holiday beside it", () => {
  const plain = nextWeekend(new Date(at("2027-01-05", "12:00")), calendar);
  expect([clock(plain.exitAt), clock(plain.returnAt)]).toEqual(["2027-01-08 16:30", "2027-01-10 21:00"]);
  const christmas = nextWeekend(new Date(at("2026-12-22", "12:00")), calendar);
  expect([clock(christmas.exitAt), clock(christmas.returnAt)]).toEqual(["2026-12-24 10:00", "2026-12-27 21:00"]);
});

test("a weekend that is nearly over or already taken moves to the next one", () => {
  expect(clock(nextWeekend(new Date(at("2027-01-10", "13:00")), calendar).exitAt)).toBe("2027-01-15 16:30");
  const taken = { exitAt: at("2027-01-08", "18:00"), returnAt: at("2027-01-10", "12:00") };
  expect(clock(nextWeekend(new Date(at("2027-01-05", "12:00")), calendar, [taken]).exitAt)).toBe("2027-01-15 16:30");
});

test("the dashboard offers a weekend only the day before it starts, and never outside classes", () => {
  const offered = (date: string) => weekendTomorrow(new Date(at(date, "12:00")), calendar) !== null;
  expect(["2027-01-06", "2027-01-07", "2027-01-08"].map(offered)).toEqual([false, true, false]);
  // The holiday on Friday moves leaving to Thursday, so Wednesday offers it.
  expect(["2026-12-23", "2026-12-24"].map(offered)).toEqual([true, false]);
  // A Thursday after the last day of classes.
  expect(offered("2027-04-08")).toBe(false);
});

test("leave days leave out an evening exit and an early return, which the portal allows", () => {
  const dates = (exit: number, back: number) => leaveDates({ exitAt: exit, returnAt: back }, calendar);
  expect(dates(at("2027-01-08", "16:30"), at("2027-01-11", "08:30"))).toEqual({ fromDate: "2027-01-09", toDate: "2027-01-10" });
  // Leaving before the last class or coming back after the first makes that day a leave day.
  expect(dates(at("2027-01-08", "14:00"), at("2027-01-11", "11:30"))).toEqual({ fromDate: "2027-01-08", toDate: "2027-01-11" });
  expect(dates(at("2027-01-08", "17:00"), at("2027-01-08", "21:00"))).toEqual({ fromDate: "2027-01-08", toDate: "2027-01-08" });
});

test("only classes that overlap the trip on class days count as missed", () => {
  const missed = (exit: number, back: number) => missedClasses({ exitAt: exit, returnAt: back }, calendar).length;
  expect(missed(at("2027-01-08", "16:30"), at("2027-01-11", "09:00"))).toBe(0);
  expect(missed(at("2027-01-08", "16:00"), at("2027-01-11", "09:30"))).toBe(2);
  expect(missed(at("2026-12-24", "17:00"), at("2026-12-27", "21:00"))).toBe(0);
});

test("a repeated leave keeps its weekdays and times and never starts in the past", () => {
  const trip = repeatTrip(request("WARDEN_APPROVED"), new Date(at("2027-01-22", "17:30")));
  expect(trip && [clock(trip.exitAt), clock(trip.returnAt)]).toEqual(["2027-01-29 17:30", "2027-01-31 21:00"]);
});

test("the warden's yes ends a short leave but sends a long one to the HoD", () => {
  const now = at("2027-01-06", "10:00");
  expect(leaveState(request("WARDEN_APPROVED", { workingDays: 2 }), 2, now)).toEqual({ kind: "approved" });
  expect(leaveState(request("WARDEN_APPROVED", { workingDays: 3 }), 2, now)).toEqual({ kind: "review", waiting: "hod" });
  expect(leaveState(request("FA_APPROVED", { advisorOnly: true }), 2, now)).toEqual({ kind: "approved" });
  expect(leaveState(request("OTHER"), 2, now)).toEqual({ kind: "review", waiting: null });
});

test("a turned down leave stays on top only until something newer is sent or its days pass", () => {
  const now = at("2027-01-06", "10:00");
  const refused = request("WARDEN_REJECTED");
  expect(currentLeaves([refused], 2, now)).toHaveLength(1);
  expect(currentLeaves([request("SUBMITTED"), refused], 2, now).map(({ request: { status } }) => status)).toEqual(["SUBMITTED"]);
  expect(currentLeaves([refused], 2, at("2027-01-11", "10:00"))).toEqual([]);
});

test("phone numbers are read the way the portal reads them", () => {
  expect(mobileNumber("+91 98765-43210")).toBe("9876543210");
  expect(mobileNumber("9198765432")).toBe("9198765432");
  expect(mobileNumber("5876543210")).toBeNull();
});

test("a draft is refused when its time has passed", () => {
  const draft = { exitAt: at("2027-01-08", "17:30"), returnAt: at("2027-01-10", "21:00"), reason: "Going home", destination: "Home", phone: "9876543210" };
  expect(draftProblem(draft, at("2027-01-08", "17:29"))).toBeNull();
  expect(draftProblem(draft, at("2027-01-08", "17:30"))?.field).toBe("exit");
});

test("the portal's answer is read without personal names, newest first", () => {
  const item = {
    id: "a", faOnly: false, fromDate: "2027-01-09", toDate: "2027-01-10", intendedExitAt: null, intendedReturnAt: null, workingDays: 0,
    reason: "Going home", destinationAddress: "Home", contactNumber: "9876543210", status: "SUBMITTED", submittedAt: "2027-01-05T10:00:00.000Z",
    advisorComment: " ", advisor: { employeeId: "1", name: "Someone" },
  };
  const page = leavePageSchema.parse({ hodDeanThresholdDays: 2, items: [item, { ...item, id: "b", status: "NEW_STEP", submittedAt: "2027-01-06T10:00:00.000Z" }] });
  expect(page.requests.map(({ id, status }) => [id, status])).toEqual([["b", "OTHER"], ["a", "SUBMITTED"]]);
  expect(page.requests[1].reviews.advisor.comment).toBeNull();
  expect(JSON.stringify(page)).not.toContain("Someone");
  expect(() => leavePageSchema.parse({ error: "unauthorized" })).toThrow();
});

test("dragging an end changes day only well into the next column, or past the top and bottom", () => {
  const drag = (x: number, y: number, column = 1) => dragEdge(x, y, column, 60, 4, 5);
  // The middle of column 1 is at 94 and the next column takes over 40 further on.
  expect(drag(133, 0.5)).toEqual({ column: 1, day: 1, y: 0.5 });
  expect(drag(135, 0.5)).toEqual({ column: 2, day: 2, y: 0.5 });
  expect(drag(94, 1.25)).toEqual({ column: 1, day: 2, y: 0.25 });
  expect(drag(94, -0.25)).toEqual({ column: 1, day: 0, y: 0.75 });
  expect(drag(30, -0.25, 0)).toEqual({ column: 0, day: 0, y: 0 });
  expect(drag(286, 1.5, 4)).toEqual({ column: 4, day: 4, y: 1 });
});

test("a repeated early start widens the day so its time is kept", () => {
  const early = { exitAt: at("2027-01-09", "06:30"), returnAt: at("2027-01-10", "21:00") };
  const hours = hoursFor(early);
  expect(minuteAt(edgeAt(early.exitAt, ["2027-01-09"], hours).y, hours)).toBe(390);
});

test("a long course name fits a narrow column", () => {
  expect(courseInitials("Object-Oriented Analysis and Design")).toBe("OOAD");
  expect(courseInitials("Blockchain")).toBe("Bloc");
});
