import { ACADEMIC_EVENTS, ACADEMIC_TERMS } from "@/data/acad-cal";
import { useAcademicCalendarStore } from "@/stores/academic-calendar-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useTimetableStore } from "@/stores/timetable-store";
import { mergeCalendarReminders } from "@/utils/calendar-reminders";
import { leaveCalendar } from "@/utils/leave";
import { useMemo } from "react";

/** The student's classes, weekends and holidays, for planning a leave. */
export function useLeaveCalendar() {
  const slots = useTimetableStore((state) => state.slots);
  const hidden = useBunkStore((state) => state.hiddenCourses);
  const custom = useAcademicCalendarStore((state) => state.customEvents);
  const overrides = useAcademicCalendarStore((state) => state.overrides);
  return useMemo(
    () => leaveCalendar(
      slots.filter(({ courseId }) => !hidden[courseId]),
      ACADEMIC_TERMS,
      mergeCalendarReminders([...ACADEMIC_EVENTS, ...custom], overrides),
    ),
    [slots, hidden, custom, overrides],
  );
}
