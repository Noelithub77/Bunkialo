import { DASHBOARD_NOTIFICATION_CHANNELS } from "@/constants/dashboard";
import type { LiveSample } from "@/utils/live-updates/samples";
import Autopilot from "@/utils/autopilot-native";
import LiveUpdates from "@/utils/live-updates/native";
import { ensureNotificationChannels, sendImmediateNotification } from "@/utils/notifications";
import { wifixEngine } from "./wifix/native";
import { pushPortalNotification } from "@/utils/portal-notification";
import { Platform } from "react-native";

type NoticeTest = "due" | "submitted" | "present" | "absent" | "shortage" | "dish" | "rewind" | "news";
type AutopilotTest = "wake" | "nudge";
export type NotificationTest = NoticeTest | LiveSample | AutopilotTest | "wifix";

const NOTICES: { value: NoticeTest; label: string }[] = [
  { value: "due", label: "Assignment due" },
  { value: "submitted", label: "Assignment submitted" },
  { value: "present", label: "Marked present" },
  { value: "absent", label: "Marked absent" },
  { value: "shortage", label: "Low attendance" },
  { value: "dish", label: "Favourite dish" },
  { value: "rewind", label: "Bunkialo Rewind" },
  { value: "news", label: "What's new" },
];
const LIVE: { value: LiveSample; label: string }[] = [
  { value: "class", label: "Live bar: in class" },
  { value: "marked", label: "Live bar: marked present" },
  { value: "lunch", label: "Live bar: lunch break" },
  { value: "walk", label: "Live bar: class in another room" },
  { value: "morning", label: "Live bar: morning summary" },
  { value: "countdown", label: "Live bar: deadline countdown" },
];

/** They wait a few seconds, so there is time to lock the phone. */
const AUTOPILOT: { value: AutopilotTest; label: string }[] = [
  { value: "wake", label: "Morning alarm, in 10 seconds" },
  { value: "nudge", label: "Class after a break, in 10 seconds" },
];

/** Only what this phone can show: scheduled notices need Android, and the live bar needs the native cards. */
export const NOTIFICATION_TESTS: { value: NotificationTest; label: string }[] = [
  ...(LiveUpdates ? LIVE : []),
  ...NOTICES.filter(({ value }) => (value !== "dish" && value !== "rewind") || Platform.OS === "android"),
  ...(Autopilot ? AUTOPILOT : []),
  ...(wifixEngine?.showSampleNotice ? [{ value: "wifix" as const, label: "Campus Wi-Fi sign-in" }] : []),
];

const isLive = (test: NotificationTest): test is LiveSample => LIVE.some(({ value }) => value === test);

const portalNotice = (kind: string, title: string, body: string) =>
  pushPortalNotification({ id: "test", kind, title, body, link: null, createdAt: "", readAt: null });

async function notice(test: NoticeTest) {
  const { updates, reminders } = DASHBOARD_NOTIFICATION_CHANNELS;
  switch (test) {
    case "due": {
      const { DEADLINE_LOOK, leadText } = await import("./dashboard-notifications");
      return { title: `Assignment 3 is due in ${leadText(30)}`, body: "Computer Networks", channelId: reminders, ...DEADLINE_LOOK };
    }
    case "submitted": {
      const { SUBMITTED_LOOK } = await import("./submitted-notice");
      return { title: "Assignment 3 is in", body: "Submitted 2 days early", channelId: updates, ...SUBMITTED_LOOK };
    }
    case "present":
      return { ...portalNotice("ATTENDANCE_PRESENT", "ICS 221", "You were marked present in Computer Networks on 2026-12-22."), channelId: "attendance" };
    case "absent":
      return { ...portalNotice("ATTENDANCE_ABSENT", "ICS 221", "You were marked absent in Computer Networks on 2026-12-22."), channelId: "attendance" };
    case "shortage":
      return { ...portalNotice("ATTENDANCE_SHORTAGE", "ICS 221", "Your attendance in Computer Networks is 58%, below the required 65%."), channelId: "attendance" };
    case "rewind": {
      const { REWIND_CHANNEL, REWIND_LOOK, rewindText } = await import("./rewind-notice");
      return { ...rewindText("Odd 2026-27"), channelId: REWIND_CHANNEL.id, ...REWIND_LOOK };
    }
    case "news": {
      const [{ POPUP_NOTICES }, { noticeContent }] = await Promise.all([import("@/data/popups"), import("./notice-notification")]);
      return noticeContent(POPUP_NOTICES[0]);
    }
    case "dish": {
      const { FAVOURITE_LOOK } = await import("./favourite-dishes");
      const { mealPhotoFile } = await import("./meal-photo-files");
      return {
        title: "Chicken Roast for lunch", body: "From 12 pm", ...FAVOURITE_LOOK, channelId: FAVOURITE_LOOK.group,
        image: await mealPhotoFile("chicken-roast", "whole"),
      };
    }
  }
}

/** Shows a sample of one notification exactly as the real one would look. */
export async function sendTestNotification(test: NotificationTest): Promise<void> {
  if (isLive(test)) {
    const [{ sampleCards }, { showSampleCards }] = await Promise.all([
      import("@/utils/live-updates/samples"), import("./live-updates"),
    ]);
    return showSampleCards(sampleCards(test, Date.now()));
  }
  if (test === "wake" || test === "nudge") return Autopilot?.showSample(test);
  if (test === "wifix") return wifixEngine?.showSampleNotice?.();
  const content = await notice(test);
  await ensureNotificationChannels([
    { id: DASHBOARD_NOTIFICATION_CHANNELS.reminders, name: "Dashboard reminders" },
    { id: DASHBOARD_NOTIFICATION_CHANNELS.updates, name: "Dashboard updates" },
    { id: "attendance", name: "Attendance" },
    { id: "favourite-dishes", name: "Favourite dishes" },
    { id: "rewind", name: "Bunkialo Rewind" },
    { id: "whats-new", name: "What's new" },
  ]);
  await sendImmediateNotification({ ...content, data: { test: true, widePicture: test === "news" } });
}
