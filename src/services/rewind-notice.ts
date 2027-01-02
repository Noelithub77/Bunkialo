import { studentCalendar } from "@/stores/student-calendar";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useRewindStore } from "@/stores/rewind-store";
import { useSettingsStore } from "@/stores/settings-store";
import { useTimetableStore } from "@/stores/timetable-store";
import {
  cancelNotificationRequests, ensureNotificationChannels, getScheduledNotificationIds, hasNotificationPermissions, scheduleDateNotification,
  sendImmediateNotification,
} from "@/utils/notifications";
import { lateRewindTerm, rewindNotice } from "@/utils/rewind";
import { AppState, Platform } from "react-native";

const COLOR = "#FFC562";
export const REWIND_CHANNEL = { id: "rewind", name: "Bunkialo Rewind" } as const;
export const REWIND_LOOK = { color: COLOR, group: REWIND_CHANNEL.id, picture: { color: COLOR, glyph: "rewind" } } as const;
export const rewindText = (term: string) => ({ title: "Your Bunkialo Rewind is ready", body: term });

const content = (term: string) => ({
  ...rewindText(term), channelId: REWIND_CHANNEL.id, ...REWIND_LOOK, data: { route: "/rewind", type: "rewind" },
});

/** Plans one notice for the evening classes end, or sends it later when that evening was missed. Safe to call again at any time. */
export async function syncRewindNotice(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Promise.all([useAttendanceStore, useSettingsStore, useRewindStore, useTimetableStore].map(({ persist }) =>
    (persist.hasHydrated() ? undefined : persist.rehydrate())));
  const { terms } = studentCalendar();
  const on = useSettingsStore.getState().notificationsEnabled && useAttendanceStore.getState().courses.length > 0 &&
    (await hasNotificationPermissions());
  const notice = on ? rewindNotice(terms, Date.now()) : null;
  const scheduled = (await getScheduledNotificationIds()).filter((id) => id.startsWith("rewind:"));
  await cancelNotificationRequests(scheduled.filter((id) => id !== notice?.id));
  const { seenTerm, toldTerm, markTold } = useRewindStore.getState();
  if (notice) {
    if (!scheduled.includes(notice.id)) {
      await ensureNotificationChannels([REWIND_CHANNEL]);
      await scheduleDateNotification({ identifier: notice.id, date: notice.date, ...content(notice.term) });
    }
    if (toldTerm !== notice.termId) markTold(notice.termId);
    return;
  }
  // An open app shows Rewind itself.
  const late = on && AppState.currentState !== "active" ? lateRewindTerm(terms, Date.now(), [seenTerm, toldTerm]) : null;
  if (!late) return;
  await ensureNotificationChannels([REWIND_CHANNEL]);
  await sendImmediateNotification({ identifier: `rewind:${late.id}:late`, ...content(late.shortTitle) });
  markTold(late.id);
}
