import { useSettingsStore } from "@/stores/settings-store";
import LiveUpdates from "./native";

/** Whether both the app's setting and Android's own live updates switch are on. */
export const isLiveBarOn = (): boolean =>
  useSettingsStore.getState().liveUpdatesEnabled && LiveUpdates?.isPromotionAllowed() === true;
