import type { AcademicTermInfo } from "@/types";
import type { RewindSource } from "@/utils/rewind";
import { readRewindSource } from "@/utils/rewind-source";
import { getPortalAttendance, getPortalCourseSessions, getPortalTerms } from "./attendance-api";
import { getLeaves } from "./leave-api";

export const fetchRewindSource = (term: AcademicTermInfo): Promise<RewindSource> => readRewindSource(term, {
  attendance: getPortalAttendance, leaves: getLeaves, sessions: getPortalCourseSessions, terms: getPortalTerms,
});
