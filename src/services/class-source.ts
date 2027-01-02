import { studentCalendar } from "@/stores/student-calendar";
import { useAcademicCalendarStore } from "@/stores/academic-calendar-store";
import { useAuthStore } from "@/stores/auth-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useTimetableStore } from "@/stores/timetable-store";
import type { TimetableSlot } from "@/types";
import { mergeCalendarReminders } from "@/utils/calendar-reminders";
import { isClassDay } from "@/utils/class-days";

export const CLASS_STORES = [useTimetableStore, useBunkStore, useAcademicCalendarStore];

/** Background work can start before the saved state has been read. */
export const loadStores = (stores: { persist: { hasHydrated: () => boolean; rehydrate: () => Promise<void> | void } }[]) =>
  Promise.all(stores.map(({ persist }) => (persist.hasHydrated() ? undefined : persist.rehydrate())));

export function isSignedOut() {
  const { isCheckingAuth, isLoggedIn } = useAuthStore.getState();
  return !isCheckingAuth && !isLoggedIn;
}

/** The student's own classes, the days they run and the names the student gave them. */
export function classSource() {
  const { courses, hiddenCourses } = useBunkStore.getState();
  const calendar = useAcademicCalendarStore.getState();
  const college = studentCalendar();
  const events = mergeCalendarReminders([...college.events, ...calendar.customEvents], calendar.overrides);
  return {
    slots: useTimetableStore.getState().slots.filter((slot) => !hiddenCourses[slot.courseId]),
    classDay: (date: string) => isClassDay(date, college.terms, events),
    name: ({ courseId, courseName }: TimetableSlot) =>
      courses.find((course) => course.courseId === courseId)?.config?.alias || courseName,
  };
}
