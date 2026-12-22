import { Toast } from "@/components/shared/ui/molecules/toast";
import { DASHBOARD_NOTIFICATION_CHANNELS } from "@/constants/dashboard";
import { REMIND_LATER, REMINDER_CATEGORY, scheduleDateNotification } from "@/utils/notifications";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";

const MINUTE = 60_000;

/** Ten minutes on, or halfway to the deadline when that is closer. */
const laterTime = (now: number, dueAt: unknown) =>
  now + (typeof dueAt === "number" && dueAt > now ? Math.min(10 * MINUTE, (dueAt - now) / 2) : 10 * MINUTE);

async function remindLater({ request }: Notifications.Notification) {
  const { title, body, data } = request.content;
  await Notifications.dismissNotificationAsync(request.identifier);
  const date = laterTime(Date.now(), data?.dueAt);
  // The first title says how long was left, which is no longer true.
  await scheduleDateNotification({
    title: (title ?? "Reminder").replace(/ is due in .+$/, " is due soon"), body: body ?? "", data, date,
    color: typeof data?.color === "string" ? data.color : undefined,
    channelId: DASHBOARD_NOTIFICATION_CHANNELS.reminders, snooze: request.content.categoryIdentifier === REMINDER_CATEGORY,
  });
  Toast.show(`Reminding you in ${Math.max(1, Math.round((date - Date.now()) / MINUTE))} min`, { type: "success" });
}

/** Opens the page a notification is about, once the student is signed in. */
export function useNotificationTaps(ready: boolean) {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!ready || !response) return;
    Notifications.clearLastNotificationResponse();
    if (response.actionIdentifier === REMIND_LATER) {
      void remindLater(response.notification).catch(() => Toast.show("Could not set the reminder", { type: "error" }));
      return;
    }
    const route = response.notification.request.content.data?.route;
    if (typeof route === "string" && route.startsWith("/") && route !== "/") router.push(route as never);
  }, [ready, response]);
}
