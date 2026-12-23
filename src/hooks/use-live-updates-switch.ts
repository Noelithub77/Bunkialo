import { useCallback, useEffect } from "react";
import { AppState } from "react-native";
import { Toast } from "@/components/shared/ui/molecules/toast";
import LiveUpdates from "@/utils/live-updates/native";

/** Opens Android's live updates switch, and calls `onDone` once the user comes back with it on. */
export function useLiveUpdatesSwitch(isWaiting: boolean, onDone: () => void) {
  const finish = useCallback(() => {
    Toast.show("Live class bar is on", { type: "success" });
    onDone();
  }, [onDone]);

  useEffect(() => {
    if (!isWaiting) return;
    // The cards themselves refresh whenever the app returns, in `useLiveUpdates`.
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && LiveUpdates?.isPromotionAllowed()) finish();
    });
    return () => subscription.remove();
  }, [finish, isWaiting]);

  return useCallback(async () => {
    const { setLiveUpdates } = await import("@/services/live-updates");
    const result = await setLiveUpdates(true);
    if (result === "needs-switch") LiveUpdates?.openPromotionSettings();
    else if (result === "done") finish();
    else Toast.show("Allow notifications for Bunkialo first", { type: "error" });
  }, [finish]);
}
