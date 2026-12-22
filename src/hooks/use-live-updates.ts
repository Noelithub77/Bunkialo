import LiveUpdates from "@/utils/live-updates/native";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useAuthStore } from "@/stores/auth-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useDashboardStore } from "@/stores/dashboard-store";
import { usePortalNotificationStore } from "@/stores/portal-notification-store";
import { useSettingsStore } from "@/stores/settings-store";
import { useTimetableStore } from "@/stores/timetable-store";
import { scheduleIdleTask } from "@/utils/scheduling";
import { useEffect } from "react";
import { AppState } from "react-native";

/** Keeps the phone's pinned cards in step with classes, colours, sign-in and submitted work. */
export function useLiveUpdates() {
  useEffect(() => {
    if (!LiveUpdates) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelIdle: (() => void) | undefined;
    const refresh = (delayMs = 600) => {
      clearTimeout(timer);
      cancelIdle?.();
      timer = setTimeout(() => {
        cancelIdle = scheduleIdleTask(() => {
          void import("@/services/live-updates")
            .then(({ syncLiveUpdates }) => syncLiveUpdates())
            .catch((error: unknown) => console.warn("Live updates failed", error));
        }, { timeoutMs: 1500 });
      }, delayMs);
    };
    const unsubscribe = [
      useTimetableStore.subscribe((state, previous) => {
        if (state.slots !== previous.slots) refresh();
      }),
      useBunkStore.subscribe((state, previous) => {
        if (state.courses !== previous.courses || state.hiddenCourses !== previous.hiddenCourses) refresh();
      }),
      useDashboardStore.subscribe((state, previous) => {
        if (state.upcomingEvents !== previous.upcomingEvents) refresh();
      }),
      useAttendanceStore.subscribe((state, previous) => {
        if (state.courses !== previous.courses) refresh();
      }),
      usePortalNotificationStore.subscribe((state, previous) => {
        if (state.items !== previous.items) refresh();
      }),
      useSettingsStore.subscribe((state, previous) => {
        if (state.notificationsEnabled !== previous.notificationsEnabled) refresh();
      }),
      useAuthStore.subscribe((state, previous) => {
        if (state.isLoggedIn !== previous.isLoggedIn || state.isCheckingAuth !== previous.isCheckingAuth) refresh();
      }),
    ];
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    refresh(2500);
    return () => {
      clearTimeout(timer);
      cancelIdle?.();
      unsubscribe.forEach((stop) => stop());
      appState.remove();
    };
  }, []);
}
