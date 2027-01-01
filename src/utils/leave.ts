import type {
  AcademicEvent, AcademicTermInfo, LeaveDetails, LeaveDraft, LeaveRequest, LeaveReviewer, LeaveTrip, TimetableSlot,
} from "@/types";
import { isClassDay, TEACHING_HOURS } from "./class-days";
import { clockText, localDate, minuteOf, nowMinute } from "./clock";

const NIGHT_RETURN = 21 * 60;
const HALF_HOUR = 30 * 60_000;

/** What the college days look like to a student. Dates are YYYY-MM-DD. */
export interface LeaveCalendar {
  slots: TimetableSlot[];
  /** Weekends and holidays. */
  isOff: (date: string) => boolean;
  hasClasses: (date: string) => boolean;
}

export function leaveCalendar(slots: TimetableSlot[], terms: AcademicTermInfo[], events: AcademicEvent[]): LeaveCalendar {
  const holidays = events.filter(({ category }) => category === "holiday");
  return {
    slots,
    isOff: (date) => [0, 6].includes(dayOf(date).getDay()) ||
      holidays.some((event) => date >= event.date && date <= (event.endDate ?? event.date)),
    hasClasses: (date) => isClassDay(date, terms, events),
  };
}

const dayOf = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
};
export const shiftDate = (date: string, days: number) => {
  const day = dayOf(date);
  day.setDate(day.getDate() + days);
  return localDate(day);
};
/** A moment on a date, in epoch milliseconds. */
export const momentOf = (date: string, minute: number) => dayOf(date).setHours(Math.floor(minute / 60), minute % 60, 0, 0);

const slotsOn = (slots: TimetableSlot[], date: string) => slots.filter(({ dayOfWeek }) => dayOfWeek === dayOf(date).getDay());

/** When the day's last class ends, or the end of teaching hours. */
export const lastClassEnd = (slots: TimetableSlot[], date: string) =>
  Math.max(0, ...slotsOn(slots, date).map(({ endTime }) => minuteOf(endTime))) || TEACHING_HOURS.end;

/** The next free weekend, stretched over any holiday that touches it. Leaves after the last class before it. */
export function nextWeekend(now: Date, { slots, isOff }: LeaveCalendar, taken: LeaveTrip[] = []): LeaveTrip {
  const today = localDate(now);
  const toSaturday = now.getDay() === 0 ? -1 : 6 - now.getDay();
  for (let week = 0; ; week += 1) {
    const saturday = shiftDate(today, toSaturday + week * 7);
    let first = saturday;
    let last = shiftDate(saturday, 1);
    while (first > shiftDate(saturday, -4) && isOff(shiftDate(first, -1))) first = shiftDate(first, -1);
    while (last < shiftDate(saturday, 5) && isOff(shiftDate(last, 1))) last = shiftDate(last, 1);
    const before = shiftDate(first, -1);
    // Once the usual time has passed, the next half hour still works until midday of the last day.
    const soon = Math.ceil((now.getTime() + HALF_HOUR) / HALF_HOUR) * HALF_HOUR;
    const exitAt = Math.max(momentOf(before, lastClassEnd(slots, before)), soon);
    const returnAt = momentOf(last, NIGHT_RETURN);
    if (exitAt > momentOf(last, 12 * 60) || taken.some((trip) => trip.exitAt < returnAt && trip.returnAt > exitAt)) continue;
    return { exitAt, returnAt };
  }
}

/** The next free weekend when it starts tomorrow, on a day with classes. That is a Thursday, or earlier when a holiday touches the weekend. */
export function weekendTomorrow(now: Date, calendar: LeaveCalendar): LeaveTrip | null {
  const trip = nextWeekend(now, calendar);
  const exitDay = localDate(new Date(trip.exitAt));
  return exitDay === shiftDate(localDate(now), 1) && calendar.hasClasses(exitDay) ? trip : null;
}

export const detailsOf = ({ reason, destination, phone }: LeaveDetails): LeaveDetails => ({ reason, destination, phone });

/** What a new leave starts with: the details sent last, or those of the newest leave on the portal. */
export const lastDetails = (sent: LeaveDetails | null, requests: LeaveRequest[]): LeaveDetails =>
  sent ?? detailsOf(requests[0] ?? { reason: "", destination: "", phone: "" });

/** A past leave moved whole weeks ahead, to its next weekday. */
export function repeatTrip(request: LeaveRequest, now: Date): LeaveTrip | null {
  if (!request.exitAt || !request.returnAt) return null;
  const exit = new Date(request.exitAt);
  const back = new Date(request.returnAt);
  while (exit.getTime() <= now.getTime()) {
    exit.setDate(exit.getDate() + 7);
    back.setDate(back.getDate() + 7);
  }
  return { exitAt: exit.getTime(), returnAt: back.getTime() };
}

/**
 * The days a trip is leave for. The portal lets someone go the evening before the first day
 * and come back the morning after the last, so days without a missed class are left out.
 */
export function leaveDates({ exitAt, returnAt }: LeaveTrip, { slots, isOff }: LeaveCalendar): { fromDate: string; toDate: string } {
  const [exit, back] = [new Date(exitAt), new Date(returnAt)];
  const [exitDay, backDay] = [localDate(exit), localDate(back)];
  const afterClasses = !isOff(exitDay) && nowMinute(exit) >= lastClassEnd(slots, exitDay);
  const firstClass = Math.min(...slotsOn(slots, backDay).map(({ startTime }) => minuteOf(startTime)), TEACHING_HOURS.end);
  const beforeClasses = !isOff(backDay) && nowMinute(back) <= firstClass;
  const fromDate = afterClasses ? shiftDate(exitDay, 1) : exitDay;
  const toDate = beforeClasses ? shiftDate(backDay, -1) : backDay;
  return toDate < fromDate ? { fromDate: exitDay, toDate: exitDay } : { fromDate, toDate };
}

const eachDay = (from: string, to: string) => {
  const days: string[] = [];
  for (let date = from; date <= to; date = shiftDate(date, 1)) days.push(date);
  return days;
};

/** Who has to approve, in order. The portal counts the days again itself. */
export function reviewRoute(workingDays: number, longLeaveDays: number, advisorOnly: boolean): LeaveReviewer[] {
  if (advisorOnly) return ["advisor"];
  return workingDays > longLeaveDays ? ["advisor", "warden", "hod", "dean"] : ["advisor", "warden"];
}

/** Classes that run while the student is away. */
export function missedClasses({ exitAt, returnAt }: LeaveTrip, { slots, hasClasses }: LeaveCalendar): TimetableSlot[] {
  if (returnAt <= exitAt) return [];
  return eachDay(localDate(new Date(exitAt)), localDate(new Date(returnAt))).filter(hasClasses).flatMap((date) =>
    slotsOn(slots, date).filter(({ startTime, endTime }) =>
      momentOf(date, minuteOf(endTime)) > exitAt && momentOf(date, minuteOf(startTime)) < returnAt));
}

export type LeaveState =
  | { kind: "review"; waiting: LeaveReviewer | null }
  | { kind: "rejected"; by: LeaveReviewer }
  | { kind: "approved" | "out" | "done" | "withdrawn" };

const WAITING: Partial<Record<LeaveRequest["status"], LeaveReviewer>> = {
  SUBMITTED: "advisor", FA_APPROVED: "warden", WARDEN_APPROVED: "hod", HOD_APPROVED: "dean",
};
const REJECTED: Partial<Record<LeaveRequest["status"], LeaveReviewer>> = {
  FA_REJECTED: "advisor", WARDEN_REJECTED: "warden", HOD_REJECTED: "hod", DEAN_REJECTED: "dean",
};

export const requestTrip = (request: LeaveRequest): LeaveTrip => ({
  exitAt: request.exitAt ? Date.parse(request.exitAt) : momentOf(request.fromDate, 0),
  returnAt: request.returnAt ? Date.parse(request.returnAt) : momentOf(request.toDate, 24 * 60 - 1),
});

export const requestRoute = (request: LeaveRequest, longLeaveDays: number) =>
  reviewRoute(request.workingDays, longLeaveDays, request.advisorOnly);

/** Where a request stands now. */
export function leaveState(request: LeaveRequest, longLeaveDays: number, now: number): LeaveState {
  const { status } = request;
  if (status === "WITHDRAWN") return { kind: "withdrawn" };
  const by = REJECTED[status];
  if (by) return { kind: "rejected", by };
  const waiting = WAITING[status] ?? null;
  const approved = status === "APPROVED" || status === "DEAN_APPROVED" ||
    (waiting !== null && status !== "SUBMITTED" && !requestRoute(request, longLeaveDays).includes(waiting));
  if (!approved) return { kind: "review", waiting };
  if (request.returnedAt || now > requestTrip(request).returnAt) return { kind: "done" };
  return { kind: request.exitedAt ? "out" : "approved" };
}

/** Who has to agree, in order, and how many of them already have. */
export function reviewProgress(request: LeaveRequest, state: LeaveState, longLeaveDays: number) {
  const reviewers = requestRoute(request, longLeaveDays);
  const agreed = state.kind === "review" ? (state.waiting ? Math.max(0, reviewers.indexOf(state.waiting)) : 0)
    : state.kind === "rejected" ? reviewers.indexOf(state.by) : reviewers.length;
  return { reviewers, agreed };
}

/** Requests that still matter: in review, approved and not over, or turned down for days ahead. Soonest first. */
export function currentLeaves(requests: LeaveRequest[], longLeaveDays: number, now: number) {
  return requests
    .map((request) => ({ request, state: leaveState(request, longLeaveDays, now) }))
    .filter(({ request, state }) =>
      state.kind === "review" || state.kind === "approved" || state.kind === "out" ||
      (state.kind === "rejected" && request === requests[0] && request.toDate >= localDate(new Date(now))))
    .sort((a, b) => requestTrip(a.request).exitAt - requestTrip(b.request).exitAt);
}

/** A ten digit Indian mobile number, or null. */
export function mobileNumber(phone: string): string | null {
  const digits = phone.replace(/[\s-]/g, "").replace(/^(\+91|91(?=\d{10}$)|0)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** What still stops a draft from being sent, checked against the portal's own rules. */
export function draftProblem(draft: LeaveDraft, now: number): { field: "exit" | "back" | keyof LeaveDetails; text: string } | null {
  if (draft.exitAt <= now) return { field: "exit", text: "That leaving time has passed" };
  if (draft.returnAt <= draft.exitAt) return { field: "back", text: "Come back after you leave" };
  if (draft.reason.trim().length < 5) return { field: "reason", text: "Add a few more words" };
  if (draft.destination.trim().length < 3) return { field: "destination", text: "Add where you are going" };
  if (!mobileNumber(draft.phone)) return { field: "phone", text: "Use a 10 digit mobile number" };
  return null;
}

const ERRORS: Record<string, string> = {
  from_date_in_past: "Those dates have already started",
  toDate_before_fromDate: "Come back after you leave",
  no_faculty_advisor_assigned: "You have no faculty advisor on the portal yet. Ask the office.",
  no_warden_assigned: "Your hostel has no warden on the portal yet. Ask the office.",
  no_warden_routing: "Your hostel has no warden on the portal yet. Ask the office.",
  leave_already_in_flight: "Another request is still in review",
  leave_overlaps_existing: "You already have leave on those days",
  intended_exit_in_past: "That leaving time has passed",
  intended_exit_out_of_range: "The leaving time is outside the leave dates",
  intended_return_out_of_range: "The return time is outside the leave dates",
  intended_return_before_exit: "Come back after you leave",
  invalid_input: "The portal did not accept a detail. Check the phone number.",
  already_exited: "You have already left on this leave",
  leave_not_withdrawable: "This request can no longer be withdrawn",
  leave_not_found: "The portal no longer has this request",
};
export const leaveErrorText = (code: string | undefined) => (code && ERRORS[code]) || "The portal did not accept it. Try again.";

const inWeekday = (at: Date) => at.toLocaleDateString("en-US", { weekday: "short" });

/** "Fri 8" */
export const dayLabel = (time: number) => `${inWeekday(new Date(time))} ${new Date(time).getDate()}`;

/** "5:30 pm" */
export const timeLabel = (time: number) => clockText(nowMinute(new Date(time)));

/** "23 Dec" */
export const dateLabel = (time: number) =>
  `${new Date(time).getDate()} ${new Date(time).toLocaleDateString("en-US", { month: "short" })}`;

/** "Dec", with the year once it is not this one. */
export function monthLabel(time: number, now: number): string {
  const month = new Date(time).toLocaleDateString("en-US", { month: "short" });
  const year = new Date(time).getFullYear();
  return year === new Date(now).getFullYear() ? month : `${month} ${year}`;
}

/** "2 nights", or "Same day". */
export function nightsLabel({ exitAt, returnAt }: LeaveTrip): string {
  const nights = Math.round((new Date(returnAt).setHours(0, 0, 0, 0) - new Date(exitAt).setHours(0, 0, 0, 0)) / 86_400_000);
  return nights < 1 ? "Same day" : `${nights} night${nights === 1 ? "" : "s"}`;
}

/** The one thing worth knowing about a trip: classes it costs, or else how long it is. */
export const tripNote = (trip: LeaveTrip, missed: number) =>
  missed ? `${missed} ${missed === 1 ? "class" : "classes"} missed` : nightsLabel(trip);

/** Initials for a narrow column: "Machine Learning" is "ML", a short alias stays as it is. */
export function courseInitials(name: string): string {
  const words = name.split(/[^\p{L}\p{N}]+/u).filter((word) => word && !/^(of|and|to|with|the|for|in|using)$/i.test(word));
  return words.length > 1 ? words.map((word) => word[0].toUpperCase()).join("").slice(0, 4) : (words[0] ?? "").slice(0, 4);
}
