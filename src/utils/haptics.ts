import {
  impactAsync, ImpactFeedbackStyle, notificationAsync, NotificationFeedbackType,
} from "expo-haptics";

type Feedback = "tick" | "tab" | "selection" | "action" | "success" | "error";

export function haptic(kind: Feedback) {
  // Optional hardware feedback must never interrupt an interaction.
  if (kind === "success" || kind === "error") {
    const pattern = kind === "success" ? NotificationFeedbackType.Success : NotificationFeedbackType.Error;
    void notificationAsync(pattern).catch(() => {});
    return;
  }
  const impact = kind === "tick" ? ImpactFeedbackStyle.Light : kind === "selection" ? ImpactFeedbackStyle.Medium : ImpactFeedbackStyle.Heavy;
  void impactAsync(impact).catch(() => {});
}
