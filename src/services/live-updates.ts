import LiveUpdates from "@/utils/live-updates/native";
import { resolveDashboardEventRoute } from "@/course/utils/event-route";
import { ACADEMIC_EVENTS, ACADEMIC_TERMS } from "@/data/acad-cal";
import { faculties } from "@/data/faculty";
import { MEAL_COLORS, MESS_MENU } from "@/data/mess";
import { facultyProfileIds } from "@/data/timetable";
import { useAcademicCalendarStore } from "@/stores/academic-calendar-store";
import { useAuthStore } from "@/stores/auth-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useDashboardStore } from "@/stores/dashboard-store";
import { useFacultyPhotoCacheStore } from "@/stores/faculty-photo-cache-store";
import { useSettingsStore } from "@/stores/settings-store";
import { useTimetableStore } from "@/stores/timetable-store";
import { mergeCalendarReminders } from "@/utils/calendar-reminders";
import { timetableColor } from "@/utils/course-color";
import { buildLivePlan, isClassDay } from "@/utils/live-updates/plan";
import { hasNotificationPermissions, requestNotificationPermissions } from "@/utils/notifications";

const LIVE_STORES = [useSettingsStore, useTimetableStore, useBunkStore, useDashboardStore, useAcademicCalendarStore];

/** Hands the phone the next days of cards. Safe to call in the background. */
export async function syncLiveUpdates(): Promise<void> {
  if (!LiveUpdates) return;
  await Promise.all(LIVE_STORES.map(({ persist }) => (persist.hasHydrated() ? undefined : persist.rehydrate())));
  const { liveUpdatesEnabled, notificationsEnabled } = useSettingsStore.getState();
  const { isCheckingAuth, isLoggedIn } = useAuthStore.getState();
  if (!liveUpdatesEnabled || !notificationsEnabled || (!isCheckingAuth && !isLoggedIn)) return LiveUpdates.clear();

  const { courses, hiddenCourses } = useBunkStore.getState();
  const slots = useTimetableStore.getState().slots.filter((slot) => !hiddenCourses[slot.courseId]);
  const calendar = useAcademicCalendarStore.getState();
  const events = mergeCalendarReminders([...ACADEMIC_EVENTS, ...calendar.customEvents], calendar.overrides);
  const configOf = (courseId: string) => courses.find((course) => course.courseId === courseId)?.config;
  // The floor plans are large, so they load only for someone who turned this on.
  const { createWalks } = await import("@/utils/live-updates/walks");

  const cards = buildLivePlan({
    now: Date.now(),
    slots,
    meals: MESS_MENU,
    mealColors: MEAL_COLORS,
    due: useDashboardStore.getState().upcomingEvents,
    classDay: (date) => isClassDay(date, ACADEMIC_TERMS, events),
    name: (slot) => configOf(slot.courseId)?.alias || slot.courseName,
    color: (slot) => timetableColor(slot.courseId, configOf(slot.courseId)?.color),
    photo: ({ faculty }) => {
      const id = facultyProfileIds[faculty?.split(" & ")[0] ?? ""];
      const url = id ? faculties.find((person) => person.id === id)?.imageUrl : null;
      return url ? useFacultyPhotoCacheStore.getState().photos[url] : undefined;
    },
    deadlineLink: (event) => {
      const route = resolveDashboardEventRoute(event);
      if (route.type === "unresolved") return "";
      return `course/${route.courseId}${route.type === "assignment" ? `/assignment/${route.assignmentId}` : ""}`;
    },
    walk: createWalks(slots),
  });
  await LiveUpdates.setPlan(JSON.stringify(cards));
}

/** Turns the live bar on or off. Returns false when notifications are blocked. */
export async function setLiveUpdates(enabled: boolean): Promise<boolean> {
  if (enabled && !(await hasNotificationPermissions()) && !(await requestNotificationPermissions())) return false;
  useSettingsStore.getState().setLiveUpdatesEnabled(enabled);
  await syncLiveUpdates();
  if (enabled && LiveUpdates && !LiveUpdates.isPromotionAllowed()) LiveUpdates.openPromotionSettings();
  return true;
}

/** Whether a deadline countdown is close enough that the usual sync interval is too slow. */
export const hasDeadlineSoon = (now = Date.now()): boolean =>
  useSettingsStore.getState().liveUpdatesEnabled &&
  useDashboardStore.getState().upcomingEvents.some(({ modulename, timesort }) =>
    modulename === "assign" && timesort * 1000 > now && timesort * 1000 < now + 55 * 60_000);
