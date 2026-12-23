import { watchWifi } from "@/services/wifix";
import { useWifixStatus } from "@/stores/wifix-status-store";
import { useEffect } from "react";
import { AppState } from "react-native";

/** Keeps the shown Wi-Fi true: looks again when Wi-Fi changes and when the app comes back. */
export function useWatchedWifi() {
  useEffect(() => {
    const look = () => void useWifixStatus.getState().run("check", { quiet: true });
    const stop = watchWifi(look);
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") look();
    });
    return () => {
      stop();
      app.remove();
    };
  }, []);
}
