import { useAcademicCalendarStore } from "@/stores/academic-calendar-store";
import { useAuthStore } from "@/stores/auth-store";
import { useAutopilotStore } from "@/stores/autopilot-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useTimetableStore } from "@/stores/timetable-store";
import Autopilot from "@/utils/autopilot-native";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

/** Keeps the phone's alarms in step with the timetable, the calendar and the Autopilot sheet. */
export function useAutopilotSync() {
  useEffect(() => {
    if (!Autopilot) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = (delayMs = 500) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void import("@/services/autopilot")
          .then(({ syncAutopilot }) => syncAutopilot())
          .catch((error: unknown) => console.warn("Autopilot failed", error));
      }, delayMs);
    };
    const unsubscribe = [
      useAutopilotStore.subscribe(() => refresh()),
      useAcademicCalendarStore.subscribe(() => refresh()),
      useTimetableStore.subscribe((state, previous) => {
        if (state.slots !== previous.slots) refresh();
      }),
      useBunkStore.subscribe((state, previous) => {
        if (state.courses !== previous.courses || state.hiddenCourses !== previous.hiddenCourses) refresh();
      }),
      useAuthStore.subscribe((state, previous) => {
        if (state.isLoggedIn !== previous.isLoggedIn || state.isCheckingAuth !== previous.isCheckingAuth) refresh();
      }),
    ];
    // Also picks up a permission the student has just allowed in the phone's settings.
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    refresh(3000);
    return () => {
      clearTimeout(timer);
      unsubscribe.forEach((stop) => stop());
      appState.remove();
    };
  }, []);
}

/** The time and the phone's permissions, read again whenever the app returns. */
export function useAutopilotAccess() {
  const read = () => ({ now: Date.now(), ...(Autopilot?.access() ?? { quiet: true, fullScreen: true }) });
  const [state, setState] = useState(read);
  useEffect(() => {
    const appState = AppState.addEventListener("change", (next) => {
      if (next === "active") setState(read());
    });
    return () => appState.remove();
  }, []);
  return state;
}
