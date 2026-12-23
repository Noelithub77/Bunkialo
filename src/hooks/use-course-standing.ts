import { useAttendanceUIStore } from "@/stores/attendance-ui-store";
import { filterPastBunks, selectCourseStats } from "@/stores/bunk-store";
import type { CourseAttendance, CourseBunkData } from "@/types";
import { filterCompletedAttendanceRecords } from "@/utils/attendance-helpers";
import { summarizeAttendance } from "@/utils/attendance-summary";
import { useMemo } from "react";

/** Where a course stands today: classes attended, missed classes and the bunks left. */
export function useCourseStanding(course: CourseAttendance | null, bunkData: CourseBunkData | undefined) {
  const basis = useAttendanceUIStore((state) => state.bunkBasis);
  return useMemo(() => {
    const bunks = bunkData ? filterPastBunks(bunkData.bunks) : [];
    const { attended, totalSessions: total, percentage: percent } = summarizeAttendance(
      course ? filterCompletedAttendanceRecords(course.records) : [], bunks,
    );
    const stats = bunkData?.isConfigured && bunkData.config
      ? selectCourseStats(bunkData, course ? { totalSessions: total, attendedSessions: attended } : undefined)
      : null;
    const margin = stats?.bufferTo80Now ?? null;
    /** Null until the course has its credits. */
    const count = !stats ? null
      : basis === "from-80" && margin !== null
        ? { basis, value: margin, caption: margin < 0 ? "below 80%" : "above 80%" }
        : { basis: "semester" as const, value: stats.heuristicBunksLeft, caption: stats.heuristicBunksLeft < 0 ? "over this sem" : "left this sem" };
    return { attended, total, percent, bunks, count };
  }, [basis, bunkData, course]);
}
