import { ACADEMIC_EVENTS, ACADEMIC_TERMS } from "@/data/acad-cal";
import { useAcademicCalendarStore } from "@/stores/academic-calendar-store";
import { mergeCalendarReminders } from "@/utils/calendar-reminders";
import { isClassDay } from "@/utils/class-days";
import { localDate } from "@/utils/clock";
import { useMemo } from "react";

/** Whether classes run today, counting holidays the student added. */
export function useClassDay(now: Date): boolean {
  const custom = useAcademicCalendarStore((state) => state.customEvents);
  const overrides = useAcademicCalendarStore((state) => state.overrides);
  const date = localDate(now);
  return useMemo(
    () => isClassDay(date, ACADEMIC_TERMS, mergeCalendarReminders([...ACADEMIC_EVENTS, ...custom], overrides)),
    [date, custom, overrides],
  );
}
