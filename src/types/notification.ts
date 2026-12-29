import type { ImageSourcePropType } from "react-native";

export interface PortalNotification {
  id: string;
  title: string;
  body: string;
  kind: string;
  link: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface PortalNotificationPage {
  unreadCount: number;
  items: PortalNotification[];
}

export type NotificationConcern = "all" | "attendance" | "app";
export type NotificationPriority = "important" | "normal";
export type NotificationPriorityFilter = "all" | NotificationPriority;
export type NotificationReadFilter = "all" | "unread" | "read";

export type NotificationInboxAction =
  | { type: "openUrl"; label: string; url: string }
  | { type: "openCourseFeedback"; label: string }
  | { type: "openCampusMap"; label: string }
  | { type: "openLiveUpdates" | "openSettings"; label: string };

export interface NotificationInboxItem {
  id: string;
  sourceId: string;
  source: Exclude<NotificationConcern, "all">;
  priority: NotificationPriority;
  kind?: string;
  title: string;
  body: string;
  createdAt: string;
  isRead: boolean;
  imageSource?: ImageSourcePropType;
  action?: NotificationInboxAction;
}

export interface PortalNotificationPresentation {
  title: string;
  body: string;
}

export type NotificationGlyph = "absent" | "present" | "deadline" | "task" | "event" | "rewind";

/** The small picture beside a notification. Builds before 1.6.0 leave it out. */
export type NotificationPicture = { color: string } & ({ glyph: NotificationGlyph } | { percent: number });

/** How a notification looks and what it stacks with. */
export interface NotificationLook {
  color?: string;
  picture?: NotificationPicture;
  /** A saved photo on Android, in place of a drawn picture, or an address in browsers. */
  image?: string;
  /** Notifications with the same group fold into one stack. */
  group?: string;
  /** Offers "Remind me later". */
  snooze?: boolean;
}
