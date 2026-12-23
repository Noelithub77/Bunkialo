import type Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";

type Look = { icon: ComponentProps<typeof Ionicons>["name"]; dark: string; light: string };

const OTHER: Look = { icon: "layers", dark: "#C3CAD6", light: "#475569" };
const LOOKS: Partial<Record<string, Look>> = {
  forum: { icon: "megaphone", dark: "#C4A8FF", light: "#6D28D9" },
  resource: { icon: "document-text", dark: "#8AB8FF", light: "#1D4ED8" },
  image: { icon: "image", dark: "#F2A6E4", light: "#A21CAF" },
  folder: { icon: "folder", dark: "#FFC562", light: "#844800" },
  assign: { icon: "create", dark: "#FF9F8F", light: "#B93815" },
  quiz: { icon: "help-circle", dark: "#9BE3B6", light: "#15803D" },
  vpl: { icon: "code-slash", dark: "#7FDDE8", light: "#0E7490" },
  attendance: { icon: "calendar", dark: "#9BE3B6", light: "#15803D" },
};

/** The icon and colour for a kind of item on a course's LMS page, so each kind is easy to spot. */
export const moduleLook = (kind: string, isDark: boolean) => {
  const { icon, dark, light } = LOOKS[kind] ?? OTHER;
  return { icon, color: isDark ? dark : light };
};
