import { useAcademicCalendarStore } from "@/stores/academic-calendar-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useTimetableStore } from "@/stores/timetable-store";
import { mergeCalendarReminders } from "@/utils/calendar-reminders";
import { leaveCalendar } from "@/utils/leave";
import { useMemo } from "react";
import { useStudentCalendar } from "@/stores/student-calendar";

/** The student's classes, weekends and holidays, for planning a leave. */
export function useLeaveCalendar() {
  const slots = useTimetableStore((state) => state.slots);
  const hidden = useBunkStore((state) => state.hiddenCourses);
  const custom = useAcademicCalendarStore((state) => state.customEvents);
  const overrides = useAcademicCalendarStore((state) => state.overrides);
  const { terms, events } = useStudentCalendar();
  return useMemo(
    () => leaveCalendar(
      slots.filter(({ courseId }) => !hidden[courseId]),
      terms,
      mergeCalendarReminders([...events, ...custom], overrides),
    ),
    [slots, hidden, terms, events, custom, overrides],
  );
}
