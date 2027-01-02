import { MESS_MENU } from "@/data/mess";
import { studentCalendar } from "@/stores/student-calendar";
import { useFavouriteDishStore } from "@/stores/favourite-dish-store";
import { useSettingsStore } from "@/stores/settings-store";
import { useTimetableStore } from "@/stores/timetable-store";
import { favouriteNotices } from "@/utils/favourite-notices";
import {
  cancelNotificationRequests, ensureNotificationChannels, getScheduledNotificationIds, hasNotificationPermissions,
  requestNotificationPermissions, scheduleDateNotification,
} from "@/utils/notifications";
import { CAMPUS_UTC_OFFSET_MINUTES } from "@/widgets/data";
import { Platform } from "react-native";
import { mealPhotoFile } from "./meal-photo-files";

const CHANNEL = "favourite-dishes";
export const FAVOURITE_LOOK = { color: "#FF7A8A", group: CHANNEL } as const;

/** Android only: a web reminder would need the server to know what someone likes to eat. */
export const FAVOURITES_AVAILABLE = Platform.OS === "android";

let queue: Promise<void> = Promise.resolve();

async function sync(): Promise<void> {
  await Promise.all([useFavouriteDishStore, useSettingsStore, useTimetableStore].map(({ persist }) =>
    (persist.hasHydrated() ? undefined : persist.rehydrate())));
  const favourites = useFavouriteDishStore.getState().dishes;
  const on = useSettingsStore.getState().notificationsEnabled && favourites.length > 0 && (await hasNotificationPermissions());
  const notices = on
    ? favouriteNotices({
        menus: MESS_MENU, favourites, terms: studentCalendar().terms, now: Date.now(), utcOffsetMinutes: CAMPUS_UTC_OFFSET_MINUTES,
      })
    : [];
  const scheduled = (await getScheduledNotificationIds()).filter((id) => id.startsWith("favourite:"));
  await cancelNotificationRequests(scheduled.filter((id) => !notices.some((notice) => notice.id === id)));
  const missing = notices.filter(({ id }) => !scheduled.includes(id));
  if (missing.length === 0) return;
  await ensureNotificationChannels([{ id: CHANNEL, name: "Favourite dishes" }]);
  for (const { id, date, title, body, photo } of missing) {
    await scheduleDateNotification({
      identifier: id, date, title, body, channelId: CHANNEL, ...FAVOURITE_LOOK,
      image: photo && (await mealPhotoFile(photo, "whole")), data: { route: "/mess", type: "favourite-dish" },
    });
  }
}

/** Plans the next days of favourite dishes. Safe to call in the background and again at any time. */
export function syncFavouriteDishes(): Promise<void> {
  if (!FAVOURITES_AVAILABLE) return Promise.resolve();
  const next = queue.then(sync, sync);
  queue = next.catch(() => undefined);
  return next;
}

/** Adds or removes a favourite. Returns false when it was added but notifications are blocked. */
export async function toggleFavouriteDish(dish: string): Promise<boolean> {
  useFavouriteDishStore.getState().toggle(dish);
  const added = useFavouriteDishStore.getState().dishes.includes(dish);
  const allowed = !added || (await hasNotificationPermissions()) || (await requestNotificationPermissions());
  await syncFavouriteDishes();
  return allowed && (!added || useSettingsStore.getState().notificationsEnabled);
}
