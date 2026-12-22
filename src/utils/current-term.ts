import type { CourseAttendance } from "@/types";

/**
 * The term of the latest sync. The portal lists only the running term, so saved
 * courses from earlier terms keep an older sync time.
 */
export const getCurrentTermId = (
  courses: Pick<CourseAttendance, "lastUpdated" | "termId">[],
): string | null => {
  let latest = courses.at(0);
  for (const course of courses) {
    if (latest && course.lastUpdated > latest.lastUpdated) latest = course;
  }
  return latest?.termId ?? null;
};
