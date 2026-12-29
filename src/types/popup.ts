import type Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps, ComponentType } from "react";
import type { ImageSourcePropType } from "react-native";

export type PopupIconType =
  | "notifications"
  | "warning"
  | "information"
  | "alert-circle"
  | "calendar"
  | "fast-food"
  | "restaurant"
  | "school"
  | "sparkles"
  | "star";

export type PopupCtaAction = "add-assistant" | "enable-live-updates" | "open-campus-map" | "open-course-feedback" | "open-url";

export interface PopupCustomContentProps {
  popup: PopupNotice;
}

export interface PopupNotice {
  id: string;
  title: string;
  description: string;
  /** Shorter words for the notification, when the description is long. */
  notificationText?: string;
  timestamp: string; // ISO date string
  icon?: PopupIconType;
  imageSource?: ImageSourcePropType;
  imageSourceDark?: ImageSourcePropType;
  imageSourceLight?: ImageSourcePropType;
  iconColor?: string;
  isImportant?: boolean;
  ctaLabel?: string;
  ctaIcon?: ComponentProps<typeof Ionicons>["name"];
  ctaAction?: PopupCtaAction;
  ctaUrl?: string;
  /** Flat dark amber instead of the usual accent gradient. */
  ctaTint?: boolean;
  /** Replaces the usual pill for the main action. */
  ctaButton?: ComponentType<{ onPress: () => void }>;
  /** Replaces the "Got it" button with a corner close button. */
  closeButton?: boolean;
  /** A link under the main action; opening it closes the popup like the close button. */
  secondaryCta?: {
    label: string;
    icon?: ComponentProps<typeof Ionicons>["name"];
    url: string;
  };
  hero?: ComponentType;
  /** Full-width artwork that replaces the spotlight and its glow. */
  banner?: ComponentType;
  customContent?: ComponentType<PopupCustomContentProps>;
  /** Leaves the notice out while this is false, for one that asks for something already done. */
  isNeeded?: () => boolean;
}
