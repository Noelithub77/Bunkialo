import WearTimetable from "../../modules/wear-timetable";
import type {
  WearTimetablePayload,
  WearTimetableSlot,
  WearTimetableSource,
} from "../../shared/wear-timetable";
import { MESS_MENU } from "@/data/mess";
import { timetableColor } from "@/utils/course-color";
import { useBunkStore } from "@/stores/bunk-store";
import { useTimetableStore } from "@/stores/timetable-store";

export type WearSyncResult =
  | { ok: true; payload: WearTimetablePayload }
  | { ok: false; message: string };

const courseColor = (courseId: string): string => {
  const course = useBunkStore.getState().courses.find(
    (item) => item.courseId === courseId,
  );
  return timetableColor(courseId, course?.config?.color);
};

const currentSlots = (): WearTimetableSlot[] => {
  const { hiddenCourses } = useBunkStore.getState();
  return useTimetableStore
    .getState()
    .slots.filter((slot) => !hiddenCourses[slot.courseId])
    .map((slot) => ({
      id: slot.id,
      courseId: slot.courseId,
      courseName: slot.courseName,
      courseColor: courseColor(slot.courseId),
      faculty: slot.faculty,
      dayOfWeek: slot.dayOfWeek,
      startTime: slot.startTime,
      endTime: slot.endTime,
      sessionType: slot.sessionType,
    }));
};

export const buildWearTimetablePayload = (
  source: WearTimetableSource = "account",
): WearTimetablePayload => ({
  version: 1,
  source,
  updatedAt: Date.now(),
  slots: source === "template" ? [] : currentSlots(),
  messMenu: MESS_MENU,
});

export const syncWearTimetable = async (
  source: WearTimetableSource = "account",
): Promise<WearSyncResult> => {
  const payload = buildWearTimetablePayload(source);
  if (!WearTimetable) {
    return {
      ok: false,
      message: "Watch sync is available in the Android app build, not Expo Go.",
    };
  }

  try {
    if (!(await WearTimetable.isAvailable())) {
      return {
        ok: false,
        message: "No Wear OS watch companion is available on this phone.",
      };
    }
    await WearTimetable.sendTimetable(JSON.stringify(payload));
    return { ok: true, payload };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error
        ? error.message
        : "Could not sync to Wear OS watch.",
    };
  }
};
