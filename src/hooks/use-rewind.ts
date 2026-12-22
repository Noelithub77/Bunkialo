import { ACADEMIC_TERMS } from "@/data/acad-cal";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useBunkStore } from "@/stores/bunk-store";
import { localDate } from "@/utils/clock";
import { buildRewind } from "@/utils/rewind";
import { useMemo } from "react";

/** The semester to look back on, using the student's own course names. */
export function useRewind(now: Date) {
  const attendance = useAttendanceStore((state) => state.courses);
  const configured = useBunkStore((state) => state.courses);
  const today = localDate(now);
  return useMemo(() => {
    const alias = new Map(configured.map(({ courseId, config }) => [courseId, config?.alias]));
    return buildRewind(
      attendance.map((course) => ({ ...course, courseName: alias.get(course.courseId) || course.courseName })),
      ACADEMIC_TERMS, today,
    );
  }, [attendance, configured, today]);
}
