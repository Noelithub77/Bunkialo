import type { AcademicTermInfo } from "@/types";
import { leaveState } from "@/utils/leave";
import { portalTermFor, type RewindSource } from "@/utils/rewind";
import { getPortalAttendance, getPortalCourseSessions, getPortalTerms } from "./attendance-api";
import { getLeaves } from "./leave-api";

async function approvedTrips({ startDate, endDate }: AcademicTermInfo): Promise<RewindSource["trips"]> {
  const { requests, longLeaveDays } = await getLeaves();
  const now = Date.now();
  return requests
    .filter((request) => request.fromDate >= startDate && request.fromDate <= endDate &&
      ["done", "out", "approved"].includes(leaveState(request, longLeaveDays, now).kind))
    .map(({ fromDate, toDate, reason }) => ({ from: fromDate, to: toDate, reason }));
}

/** Reads one finished semester. The portal leaves it out of its answers unless its term is named. */
export async function fetchRewindSource(term: AcademicTermInfo): Promise<RewindSource> {
  const portalTerm = portalTermFor(await getPortalTerms(), term.id);
  if (!portalTerm) return { termId: term.id, fetchedAt: 0, courses: [], trips: [] };
  const [{ courses }, trips] = await Promise.all([
    getPortalAttendance(portalTerm.id),
    approvedTrips(term).catch((error: unknown) => {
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
      const { faculty, sessions } = await getPortalCourseSessions(courseId, portalTerm.id);
      return {
        code, name, total, attended: present, faculty,
        sessions: sessions.map(({ date, startTime, endTime, status }) => ({ date, start: startTime, end: endTime, status })),
      };
    })),
  };
}
