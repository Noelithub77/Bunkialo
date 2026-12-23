import { Colors } from "@/constants/theme";

/** What a missed class counts as now. */
export type MissedState = "missed" | "duty-leave" | "present";

export const missedState = ({ isMarkedPresent, isDutyLeave }: { isMarkedPresent: boolean; isDutyLeave: boolean }): MissedState =>
  isMarkedPresent ? "present" : isDutyLeave ? "duty-leave" : "missed";

const LOOKS = {
  missed: { icon: "close", label: "Missed", dark: Colors.dark.dangerInk, light: Colors.light.dangerInk },
  "duty-leave": { icon: "briefcase", label: "Duty leave", dark: "#8AB8FF", light: "#1D4ED8" },
  present: { icon: "checkmark", label: "Present", dark: Colors.dark.goodInk, light: Colors.light.goodInk },
} as const;

/** Red for missed, blue for duty leave and teal for present, everywhere a missed class shows. */
export const missedLook = (state: MissedState, isDark: boolean) => {
  const { icon, label, dark, light } = LOOKS[state];
  return { icon, label, color: isDark ? dark : light };
};

/** "10AM - 11AM" becomes "10 am". */
export const startOf = (timeSlot: string | null | undefined): string | null => {
  const match = /^\s*(\d{1,2})(?::(\d{2}))?\s*([AP]M)/i.exec(timeSlot ?? "");
  if (!match) return timeSlot || null;
  const [, hour, minute, half] = match;
  return `${hour}${minute && minute !== "00" ? `:${minute}` : ""} ${half.toLowerCase()}`;
};
