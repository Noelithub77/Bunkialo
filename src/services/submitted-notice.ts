import { DASHBOARD_NOTIFICATION_CHANNELS } from "@/constants/dashboard";
import { resolveDashboardEventRoute } from "@/course/utils/event-route";
import { useSettingsStore } from "@/stores/settings-store";
import type { NotificationLook, TimelineEvent } from "@/types";
import { ensureNotificationChannels, hasNotificationPermissions, sendImmediateNotification } from "@/utils/notifications";
import { submittedText, vanishedAssignments } from "@/utils/submitted";
import { fetchAssignmentDetails } from "./assignment";

const SUBMITTED_COLOR = "#36D988";
export const SUBMITTED_LOOK: NotificationLook = {
  color: SUBMITTED_COLOR, group: "deadlines", picture: { color: SUBMITTED_COLOR, glyph: "present" },
};
const MOST_AT_ONCE = 3;

/** Confirms work handed in on the website with a green tick, once the LMS itself says so. */
export async function announceSubmitted(before: TimelineEvent[], after: TimelineEvent[]): Promise<void> {
  if (!useSettingsStore.getState().notificationsEnabled) return;
  const gone = vanishedAssignments(before, after, Date.now()).slice(0, MOST_AT_ONCE);
  if (gone.length === 0 || !(await hasNotificationPermissions())) return;
  await ensureNotificationChannels([{ id: DASHBOARD_NOTIFICATION_CHANNELS.updates, name: "Dashboard updates" }]);
  for (const event of gone) {
    const route = resolveDashboardEventRoute(event);
    if (route.type !== "assignment") continue;
    const body = submittedText(await fetchAssignmentDetails(route.assignmentId));
    if (!body) continue;
    await sendImmediateNotification({
      identifier: `submitted-${event.id}`,
      title: `${event.activityname} is in`,
      body,
      channelId: DASHBOARD_NOTIFICATION_CHANNELS.updates,
      data: { route: `/course/${route.courseId}/assignment/${route.assignmentId}`, type: "dashboard-submitted" },
      ...SUBMITTED_LOOK,
    });
  }
}
