import { ACADEMIC_TERMS } from "@/data/acad-cal";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useSettingsStore } from "@/stores/settings-store";
import {
  cancelNotificationRequests, ensureNotificationChannels, getScheduledNotificationIds, hasNotificationPermissions, scheduleDateNotification,
} from "@/utils/notifications";
import { rewindNotice } from "@/utils/rewind";
import { Platform } from "react-native";

const COLOR = "#FFC562";
export const REWIND_CHANNEL = { id: "rewind", name: "Bunkialo Rewind" } as const;
export const REWIND_LOOK = { color: COLOR, group: REWIND_CHANNEL.id, picture: { color: COLOR, glyph: "rewind" } } as const;
export const rewindText = (term: string) => ({ title: "Your Bunkialo Rewind is ready", body: term });

/** Plans one notice for the evening classes end. Safe to call again at any time. */
export async function syncRewindNotice(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Promise.all([useAttendanceStore, useSettingsStore].map(({ persist }) =>
    (persist.hasHydrated() ? undefined : persist.rehydrate())));
  const on = useSettingsStore.getState().notificationsEnabled && useAttendanceStore.getState().courses.length > 0 &&
    (await hasNotificationPermissions());
  const notice = on ? rewindNotice(ACADEMIC_TERMS, Date.now()) : null;
  const scheduled = (await getScheduledNotificationIds()).filter((id) => id.startsWith("rewind:"));
  await cancelNotificationRequests(scheduled.filter((id) => id !== notice?.id));
  if (!notice || scheduled.includes(notice.id)) return;
  await ensureNotificationChannels([REWIND_CHANNEL]);
  await scheduleDateNotification({
    identifier: notice.id, date: notice.date, ...rewindText(notice.term), channelId: REWIND_CHANNEL.id, ...REWIND_LOOK,
    data: { route: "/rewind", type: "rewind" },
  });
}
