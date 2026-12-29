import { usePopupStore } from "@/stores/popup-store";
import { useSettingsStore } from "@/stores/settings-store";
import type { PopupCtaAction, PopupNotice } from "@/types";
import { ensureNotificationChannels, hasNotificationPermissions, sendImmediateNotification } from "@/utils/notifications";
import { noticePicture } from "./notice-picture";

export const NOTICE_CHANNEL = { id: "whats-new", name: "What's new" } as const;

/** Where a tap goes. A notice that opens a website opens the app instead. */
const ROUTES: Partial<Record<PopupCtaAction, string>> = {
  "add-assistant": "/settings",
  "enable-live-updates": "/settings",
  "open-campus-map": "/campus-map",
  "open-course-feedback": "/course-feedback",
};

export async function noticeContent(notice: PopupNotice) {
  return {
    title: notice.title,
    body: notice.notificationText ?? notice.description,
    channelId: NOTICE_CHANNEL.id,
    color: notice.iconColor,
    group: NOTICE_CHANNEL.id,
    image: await noticePicture(notice.id),
    // The picture fills the open notification. Builds up to 2.2.0 (79) show it small.
    data: { type: "notice-popup", widePicture: true, route: (notice.ctaAction && ROUTES[notice.ctaAction]) ?? "/" },
  };
}

/** Sends the notice beside its popup, once. */
export async function sendNoticeNotification(notice: PopupNotice): Promise<void> {
  if (!useSettingsStore.getState().notificationsEnabled) return;
  if (usePopupStore.getState().notifiedPopupIds.includes(notice.id)) return;
  try {
    if (!(await hasNotificationPermissions())) return;
    await ensureNotificationChannels([NOTICE_CHANNEL]);
    await sendImmediateNotification(await noticeContent(notice));
    usePopupStore.getState().markAsNotified(notice.id);
  } catch (error) {
    // The popup itself is already open.
    console.warn("Notice could not be sent as a notification", error);
  }
}
