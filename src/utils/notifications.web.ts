import { webNotificationIdentifier } from "./portal-notification";
import { readPushMemory, rememberPush, takeReminders } from "./push-memory";
import type { NotificationLook } from "@/types";
import type { NotificationChannelConfig } from "./notifications.types";

const DAY_MS = 24 * 60 * 60 * 1000;

const parsePublicKey = (value: unknown): string => {
  if (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Record<string, unknown>).publicKey === "string" &&
    ((value as Record<string, unknown>).publicKey as string).length > 0
  ) {
    return (value as Record<string, unknown>).publicKey as string;
  }
  throw new Error("Invalid push public key response.");
};

const parseSubscribedStatus = (value: unknown): boolean => {
  if (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Record<string, unknown>).subscribed === "boolean"
  ) {
    return (value as Record<string, unknown>).subscribed as boolean;
  }
  throw new Error("Invalid push status response.");
};

const base64UrlToBytes = (value: string): ArrayBuffer => {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const decoded = atob(padded);
  const buffer = new ArrayBuffer(decoded.length);
  const bytes = new Uint8Array(buffer);
  for (let index = 0; index < decoded.length; index += 1) {
    bytes[index] = decoded.charCodeAt(index);
  }
  return buffer;
};

const getRegistration = async (): Promise<ServiceWorkerRegistration> => {
  if (!("serviceWorker" in navigator)) throw new Error("Service workers are unavailable.");
  return navigator.serviceWorker.ready;
};

const saveSubscription = async (
  subscription: PushSubscription,
): Promise<void> => {
  const response = await fetch("/api/push/subscription", {
    body: JSON.stringify(subscription.toJSON()),
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  if (!response.ok) throw new Error("Could not save the push subscription.");
  rememberPush({ endpoint: subscription.endpoint, savedAt: Date.now() });
};

const ensurePushSubscription = async (): Promise<boolean> => {
  if (!("PushManager" in globalThis) || Notification.permission !== "granted") return false;
  const registration = await getRegistration();
  const existing = await registration.pushManager.getSubscription();
  if (existing) {
    const { endpoint, savedAt = 0 } = readPushMemory();
    // Told again once a week, in case the server dropped it.
    if (endpoint === existing.endpoint && Date.now() - savedAt < 7 * DAY_MS) return true;
    await saveSubscription(existing);
    return true;
  }
  const keyResponse = await fetch("/api/push/key", { credentials: "same-origin" });
  if (!keyResponse.ok) return false;
  const publicKey = parsePublicKey(await keyResponse.json());
  const subscription = await registration.pushManager.subscribe({
    applicationServerKey: base64UrlToBytes(publicKey),
    userVisibleOnly: true,
  });
  await saveSubscription(subscription);
  return true;
};

export const ensureNotificationChannels = async (
  _channels: NotificationChannelConfig[],
): Promise<void> => undefined;

export const hasNotificationPermissions = async (): Promise<boolean> => {
  if (!("Notification" in globalThis) || Notification.permission !== "granted") return false;
  if (readPushMemory().endpoint) return true;
  try {
    const response = await fetch("/api/push/status", { credentials: "same-origin" });
    return response.ok && parseSubscribedStatus(await response.json());
  } catch {
    return false;
  }
};

export const requestNotificationPermissions = async (): Promise<boolean> => {
  if (!("Notification" in globalThis) || !("serviceWorker" in navigator)) return false;
  const permission = Notification.permission === "default"
    ? await Notification.requestPermission()
    : Notification.permission;
  return permission === "granted" && (await ensurePushSubscription());
};

export const initializeNotifications = async (): Promise<void> => {
  if ("Notification" in globalThis && Notification.permission === "granted") {
    await ensurePushSubscription();
  }
};

type Reminder = { body: string; date: number; id: string; title: string; url: string };
const BATCH_MS = 300;
/** Reminders to add, or null to drop one, sent together. */
let changes = new Map<string, Reminder | null>();

const change = (id: string, reminder: Reminder | null): void => {
  if (changes.size === 0) setTimeout(sendChanges, BATCH_MS);
  changes.set(id, reminder);
};

const sendChanges = (): void => {
  if (changes.size === 0) return;
  const entries = [...changes];
  changes = new Map();
  // When this fails, the next sync says which reminders the server has, and the missing ones are sent again.
  void fetch("/api/push/reminders", {
    body: JSON.stringify({
      add: entries.flatMap(([, reminder]) => reminder ?? []),
      remove: entries.flatMap(([id, reminder]) => reminder ? [] : id),
    }),
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    method: "POST",
  }).catch((error: unknown) => console.warn("Reminders could not be saved", error));
};

/** The page a tap opens. Only pages of this app. */
const pageOf = (data?: Record<string, unknown>): string =>
  typeof data?.route === "string" && data.route.startsWith("/") && !data.route.startsWith("//") ? data.route : "/";

export const scheduleDateNotification = async (params: NotificationLook & {
  identifier?: string;
  body: string;
  channelId?: string;
  data?: Record<string, unknown>;
  date: Date | number;
  title: string;
}): Promise<string> => {
  const id = params.identifier ? webNotificationIdentifier(params.identifier) : crypto.randomUUID();
  const date = typeof params.date === "number" ? params.date : params.date.getTime();
  change(id, { body: params.body.slice(0, 500) || " ", date, id, title: params.title.slice(0, 160), url: pageOf(params.data) });
  return id;
};

export const sendImmediateNotification = async (params: NotificationLook & {
  identifier?: string;
  body: string;
  channelId?: string;
  data?: Record<string, unknown>;
  title: string;
}): Promise<string> => {
  // The page is open, so the browser shows it without our server.
  const id = params.identifier ? webNotificationIdentifier(params.identifier) : crypto.randomUUID();
  // Chrome shows a wide picture under the text. Safari leaves it out.
  const options: NotificationOptions & { image?: string } = {
    badge: "/icons/icon-192.png",
    body: params.body,
    data: { url: pageOf(params.data) },
    icon: "/icons/icon-192.png",
    image: params.image,
    tag: id,
  };
  await (await getRegistration()).showNotification(params.title, options);
  return id;
};

export const cancelNotificationRequests = async (
  notificationIds: string[],
): Promise<void> => {
  for (const id of notificationIds) change(id, null);
};

export const cancelAllNotifications = async (): Promise<void> => {
  changes.clear();
  await fetch("/api/push/reminders", { credentials: "same-origin", method: "DELETE" });
};

export const requestNotificationPermissionsWithExplanation = requestNotificationPermissions;

/** What the last sync said is waiting on the server. Null means the reminders this browser remembers still stand. */
export const getScheduledNotificationIds = async (): Promise<string[] | null> => takeReminders();
