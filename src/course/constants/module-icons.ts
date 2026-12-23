import type Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";

type IconName = ComponentProps<typeof Ionicons>["name"];

const UNKNOWN_ICON: IconName = "layers-outline";
const MODULE_ICONS: Partial<Record<string, IconName>> = {
  forum: "megaphone-outline",
  attendance: "calendar-outline",
  resource: "document-text-outline",
  folder: "folder-open-outline",
  assign: "create-outline",
  quiz: "help-circle-outline",
  vpl: "code-slash-outline",
};

/** The icon for a kind of item on a course's LMS page. */
export const moduleIcon = (moduleType: string): IconName => MODULE_ICONS[moduleType] ?? UNKNOWN_ICON;
