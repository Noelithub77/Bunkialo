import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";
import { zustandStorage } from "@/stores/storage";
import type { NotificationLook, NotificationPicture } from "@/types";
import { drawNotificationPicture } from "./notification-picture";
import type { NotificationChannelConfig } from "./notifications.types";

export const REMINDER_CATEGORY = "bunkialoReminder";
export const REMIND_LATER = "remindLater";

const NOTIFICATION_PERMISSIONS_ASKED = "notification_permissions_asked";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export const ensureNotificationChannels = async (
  channels: NotificationChannelConfig[],
): Promise<void> => {
  if (Platform.OS !== "android") {
    return;
  }

  await Promise.all(
    channels.map((channel) =>
      Notifications.setNotificationChannelAsync(channel.id, {
        name: channel.name,
        importance: AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: channel.lightColor ?? "#FF231F7C",
      }),
    ),
  );
};

export const hasNotificationPermissions = async (): Promise<boolean> => {
  const { status } = await Notifications.getPermissionsAsync();
  return status === "granted";
};

export const requestNotificationPermissions = async (): Promise<boolean> => {
  await ensureNotificationChannels([{ id: "default", name: "Default" }]);

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  return finalStatus === "granted";
};

let initializeNotificationsPromise: Promise<void> | null = null;

export const initializeNotifications = async (): Promise<void> => {
  if (initializeNotificationsPromise) {
    return initializeNotificationsPromise;
  }

  initializeNotificationsPromise = (async () => {
    await ensureNotificationChannels([
      { id: "default", name: "Default" },
      { id: "attendance", name: "Attendance updates" },
    ]);
    if (Platform.OS === "android") {
      await Notifications.setNotificationCategoryAsync(REMINDER_CATEGORY, [
        { identifier: REMIND_LATER, buttonTitle: "Remind me later", options: { opensAppToForeground: true } },
      ]);
    }

    const hasAsked = await zustandStorage.getItem(
      NOTIFICATION_PERMISSIONS_ASKED,
    );
    if (hasAsked) {
      return;
    }

    await requestNotificationPermissions();
    await zustandStorage.setItem(NOTIFICATION_PERMISSIONS_ASKED, "true");
  })().catch((error: unknown) => {
    initializeNotificationsPromise = null;
    throw error;
  });

  return initializeNotificationsPromise;
};

const pictureFile = (picture: NotificationPicture): string | undefined => {
  const subject = "percent" in picture ? `ring${Math.round(picture.percent)}` : picture.glyph;
  try {
    const file = new File(Paths.cache, `notification-v1-${subject}-${picture.color.slice(1).toLowerCase()}.png`);
    if (!file.exists) file.write(drawNotificationPicture(picture));
    return file.uri;
  } catch {
    // The text matters more than its picture.
    return undefined;
  }
};

const lookContent = ({ color, group, image, picture, snooze }: NotificationLook) => ({
  color,
  threadIdentifier: group,
  image: Platform.OS === "android" ? image ?? (picture && pictureFile(picture)) : undefined,
  categoryIdentifier: snooze ? REMINDER_CATEGORY : undefined,
});

export const scheduleDateNotification = async (params: NotificationLook & {
  identifier?: string;
  body: string;
  channelId?: string;
  data?: Record<string, unknown>;
  date: Date | number;
  title: string;
}): Promise<string> => {
  return Notifications.scheduleNotificationAsync({
    identifier: params.identifier,
    content: {
      title: params.title,
      body: params.body,
      data: params.data,
      ...lookContent(params),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: params.date,
      channelId: params.channelId,
    },
  });
};

export const sendImmediateNotification = async (params: NotificationLook & {
  identifier?: string;
  body: string;
  channelId?: string;
  data?: Record<string, unknown>;
  title: string;
}): Promise<string> => {
  return Notifications.scheduleNotificationAsync({
    identifier: params.identifier,
    content: {
      title: params.title,
      body: params.body,
      data: params.data,
      ...lookContent(params),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 1,
      channelId: params.channelId,
    },
  });
};

export const cancelNotificationRequests = async (
  notificationIds: string[],
): Promise<void> => {
  await Promise.all(
    notificationIds.map((id) =>
      Notifications.cancelScheduledNotificationAsync(id),
    ),
  );
};

export const cancelAllNotifications = async (): Promise<void> => {
  await Notifications.cancelAllScheduledNotificationsAsync();
};

export const requestNotificationPermissionsWithExplanation =
  async (): Promise<boolean> => {
    return requestNotificationPermissions();
  };

export const getScheduledNotificationIds = async (): Promise<string[]> => (await Notifications.getAllScheduledNotificationsAsync()).map((request) => request.identifier);
