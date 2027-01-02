import { useAcademicCalendarStore } from "@/stores/academic-calendar-store";
import { mergeCalendarReminders } from "@/utils/calendar-reminders";
import { isClassDay } from "@/utils/class-days";
import { localDate } from "@/utils/clock";
import { useMemo } from "react";
import { useStudentCalendar } from "@/stores/student-calendar";

/** Whether classes run today, counting holidays the student added. */
export function useClassDay(now: Date): boolean {
  const custom = useAcademicCalendarStore((state) => state.customEvents);
  const overrides = useAcademicCalendarStore((state) => state.overrides);
  const { terms, events } = useStudentCalendar();
  const date = localDate(now);
  return useMemo(
    () => isClassDay(date, terms, mergeCalendarReminders([...events, ...custom], overrides)),
    [date, terms, events, custom, overrides],
  );
}
