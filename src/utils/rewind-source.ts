import type { AcademicTermInfo, AttendanceTerm, LeavePage, PortalAttendanceSummary, PortalCourseSessions } from "@/types";
import { leaveState } from "./leave";
import { portalTermFor, type RewindSource } from "./rewind";

/** How to ask the portal. The phone asks it directly, and our server does it for browsers. */
export interface RewindReads {
  attendance: (termId: string) => Promise<PortalAttendanceSummary>;
  leaves: () => Promise<LeavePage>;
  sessions: (courseId: string, termId: string) => Promise<PortalCourseSessions>;
  terms: () => Promise<AttendanceTerm[]>;
}

const approvedTrips = ({ requests, longLeaveDays }: LeavePage, { startDate, endDate }: AcademicTermInfo): RewindSource["trips"] => {
  const now = Date.now();
  return requests
    .filter((request) => request.fromDate >= startDate && request.fromDate <= endDate &&
      ["done", "out", "approved"].includes(leaveState(request, longLeaveDays, now).kind))
    .map(({ fromDate, toDate, reason }) => ({ from: fromDate, to: toDate, reason }));
};

/** Reads one finished semester. The portal leaves it out of its answers unless its term is named. */
export async function readRewindSource(term: AcademicTermInfo, read: RewindReads): Promise<RewindSource> {
  const portalTerm = portalTermFor(await read.terms(), term.id);
  // A new student has no such semester. Remembered for a day, like any other copy.
  if (!portalTerm) return { termId: term.id, fetchedAt: Date.now(), courses: [], trips: [] };
  const [{ courses }, trips] = await Promise.all([
    read.attendance(portalTerm.id),
    read.leaves().then((page) => approvedTrips(page, term)).catch((error: unknown) => {
      console.warn("Rewind goes on without leaves", error);
      return null;
    }),
  ]);
  return {
    termId: term.id,
    // Without the leaves the copy counts as old, so the next visit asks again.
    fetchedAt: trips ? Date.now() : 0,
    trips: trips ?? [],
    courses: await Promise.all(courses.map(async ({ courseId, code, name, total, present }) => {
      const { faculty, sessions } = await read.sessions(courseId, portalTerm.id);
      return {
        code, name, total, attended: present, faculty,
        sessions: sessions.map(({ date, startTime, endTime, status }) => ({ date, start: startTime, end: endTime, status })),
      };
    })),
  };
}
