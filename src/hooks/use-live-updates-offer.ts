import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { Toast } from "@/components/shared/ui/molecules/toast";
import LiveUpdates from "@/utils/live-updates/native";

/** Turns the live class bar on from its popup, waiting for Android's own switch when that is off. */
export function useLiveUpdatesOffer(onDone: () => void) {
  const [needsSwitch, setNeedsSwitch] = useState(false);

  const finish = useCallback(() => {
    Toast.show("Live class bar is on", { type: "success" });
    onDone();
  }, [onDone]);

  useEffect(() => {
    if (!needsSwitch) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active" || !LiveUpdates?.isPromotionAllowed()) return;
      void import("@/services/live-updates").then(({ syncLiveUpdates }) => syncLiveUpdates());
      finish();
    });
    return () => subscription.remove();
  }, [finish, needsSwitch]);

  const turnOn = useCallback(async () => {
    if (needsSwitch) {
      LiveUpdates?.openPromotionSettings();
      return;
    }
    const { setLiveUpdates } = await import("@/services/live-updates");
    const result = await setLiveUpdates(true);
    if (result === "needs-switch") setNeedsSwitch(true);
    else if (result === "done") finish();
    else Toast.show("Allow notifications for Bunkialo first", { type: "error" });
  }, [finish, needsSwitch]);

  const reset = useCallback(() => setNeedsSwitch(false), []);

  return { needsSwitch, reset, turnOn };
}
