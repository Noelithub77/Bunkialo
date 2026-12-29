import LiveUpdates from "@/utils/live-updates/native";
import { resolveDashboardEventRoute } from "@/course/utils/event-route";
import { faculties } from "@/data/faculty";
import { MEAL_COLORS, MESS_MENU } from "@/data/mess";
import { facultyProfileIds } from "@/data/timetable";
import { useAttendanceStore } from "@/stores/attendance-store";
import { filterPastBunks, selectCourseStats, useBunkStore } from "@/stores/bunk-store";
import { useDashboardStore } from "@/stores/dashboard-store";
import { useFacultyPhotoCacheStore } from "@/stores/faculty-photo-cache-store";
import { usePortalNotificationStore } from "@/stores/portal-notification-store";
import { useSettingsStore } from "@/stores/settings-store";
import type { LiveCard } from "@/types";
import * as Application from "expo-application";
import { timetableColor } from "@/utils/course-color";
import { checkDelay, isClassCheckDue } from "@/utils/live-updates/class-checks";
import { markedPercent } from "@/utils/live-updates/marked";
import { buildLivePlan } from "@/utils/live-updates/plan";
import { CLASS_STORES, classSource, isSignedOut, loadStores } from "./class-source";
import { isDishPhoto, mealPhotoFile } from "./meal-photo-files";
import { hasNotificationPermissions, requestNotificationPermissions } from "@/utils/notifications";

const phoneDelay = () => checkDelay(Application.getAndroidId());

const LIVE_STORES = [...CLASS_STORES, useSettingsStore, useDashboardStore, useAttendanceStore, usePortalNotificationStore];

/** Swaps each dish's name for its saved photo. A photo that could not be saved leaves the words on black. */
const withPhotoFiles = (cards: LiveCard[]): Promise<LiveCard[]> => Promise.all(cards.map(async (card) => {
  if (card.kind !== "meal" || !card.picture) return card;
  const { photo, ...picture } = card.picture;
  const file = photo && isDishPhoto(photo) ? await mealPhotoFile(photo, "whole") : undefined;
  return { ...card, picture: { ...picture, ...(file && { photo: file }) } };
}));

/** Hands the phone the next days of cards. Safe to call in the background. */
export async function syncLiveUpdates(): Promise<void> {
  if (!LiveUpdates) return;
  const cards = await plannedCards();
  if (!cards) return LiveUpdates.clear();
  await LiveUpdates.setPlan(JSON.stringify(await withPhotoFiles(cards)));
}

/** Puts sample cards in front of the real ones until the next sync. */
export async function showSampleCards(samples: LiveCard[]): Promise<void> {
  await LiveUpdates?.setPlan(JSON.stringify(await withPhotoFiles([...samples, ...((await plannedCards()) ?? [])])));
}

/** The next days of cards, or null while the live bar is off. */
async function plannedCards(): Promise<LiveCard[] | null> {
  await loadStores(LIVE_STORES);
  const { liveUpdatesEnabled, notificationsEnabled } = useSettingsStore.getState();
  if (!liveUpdatesEnabled || !notificationsEnabled || isSignedOut()) return null;

  const { courses } = useBunkStore.getState();
  const classes = classSource();
  const courseOf = (courseId: string) => courses.find((course) => course.courseId === courseId);
  const configOf = (courseId: string) => courseOf(courseId)?.config;
  const attendance = useAttendanceStore.getState().courses;
  const notices = usePortalNotificationStore.getState().items;
  const now = Date.now();
  // The floor plans are large, so they load only while the live bar is on.
  const { createWalks } = await import("@/utils/live-updates/walks");

  return buildLivePlan({
    ...classes,
    now,
    checkDelay: phoneDelay(),
    meals: MESS_MENU,
    mealColors: MEAL_COLORS,
    due: useDashboardStore.getState().upcomingEvents,
    color: (slot) => timetableColor(slot.courseId, configOf(slot.courseId)?.color),
    photo: ({ faculty }) => {
      const id = facultyProfileIds[faculty?.split(" & ")[0] ?? ""];
      const url = id ? faculties.find((person) => person.id === id)?.imageUrl : null;
      return url ? useFacultyPhotoCacheStore.getState().photos[url] : undefined;
    },
    bunks: ({ courseId }) => {
      const course = courseOf(courseId);
      if (!course?.config) return undefined;
      const { bunksLeft, totalBunks } = selectCourseStats(course);
      return { left: bunksLeft, allowed: totalBunks };
    },
    marked: ({ courseId, startTime }, date) => {
      const course = attendance.find((item) => item.courseId === courseId);
      return course && markedPercent({
        course, bunks: filterPastBunks(courseOf(courseId)?.bunks ?? []), notices, date, startTime, now,
      });
    },
    deadlineLink: (event) => {
      const route = resolveDashboardEventRoute(event);
      if (route.type === "unresolved") return "";
      return `course/${route.courseId}${route.type === "assignment" ? `/assignment/${route.assignmentId}` : ""}`;
    },
    walk: createWalks(classes.slots),
  });
}

/** Turns the live bar on or off, and says what the user still has to allow. */
export async function setLiveUpdates(enabled: boolean): Promise<"done" | "needs-switch" | "no-permission"> {
  if (enabled && !(await hasNotificationPermissions()) && !(await requestNotificationPermissions())) return "no-permission";
  useSettingsStore.getState().setLiveUpdatesEnabled(enabled);
  await syncLiveUpdates();
  return enabled && LiveUpdates && !LiveUpdates.isPromotionAllowed() ? "needs-switch" : "done";
}

/** Whether a class just started or ended, or half an hour passed between them. */
export async function isClassCheckNow(now = Date.now()): Promise<boolean> {
  if (!LiveUpdates) return false;
  await loadStores(CLASS_STORES);
  return isClassCheckDue({ ...classSource(), delay: phoneDelay() }, now);
}

/** Whether a deadline countdown is close enough that the usual sync interval is too slow. */
export const hasDeadlineSoon = (now = Date.now()): boolean =>
  LiveUpdates !== null &&
  useSettingsStore.getState().liveUpdatesEnabled &&
  useDashboardStore.getState().upcomingEvents.some(({ modulename, timesort }) =>
    modulename === "assign" && timesort * 1000 > now && timesort * 1000 < now + 55 * 60_000);
