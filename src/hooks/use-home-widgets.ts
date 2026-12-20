import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import { useAuthStore } from "@/stores/auth-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useTimetableStore } from "@/stores/timetable-store";
import { scheduleIdleTask } from "@/utils/scheduling";

export function useHomeWidgets() {
  useEffect(() => {
    if (Platform.OS === "web") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelIdle: (() => void) | undefined;
    let disposed = false;
    let running = false;
    let pending = false;
    const flush = async () => {
      if (running) {
        pending = true;
        return;
      }
      running = true;
      try {
        const { syncHomeWidgets } = await import("@/widgets/sync");
        await syncHomeWidgets();
      } catch (error) {
        console.warn("Widget refresh failed", error);
      } finally {
        running = false;
        if (pending && !disposed) {
          pending = false;
          refresh();
        }
      }
    };
    const refresh = (delayMs = 400) => {
      clearTimeout(timer);
      cancelIdle?.();
      timer = setTimeout(() => {
        if (disposed) return;
        cancelIdle = scheduleIdleTask(() => {
          if (!disposed) void flush();
        }, { timeoutMs: 1000 });
      }, delayMs);
    };
    const unsubscribe = [
      useTimetableStore.subscribe((state, previous) => {
        if (state.slots !== previous.slots) refresh();
      }),
      useBunkStore.subscribe((state, previous) => {
        if (
          state.courses !== previous.courses ||
          state.hiddenCourses !== previous.hiddenCourses ||
          state.hasHydrated !== previous.hasHydrated
        )
          refresh();
      }),
      useAuthStore.subscribe((state, previous) => {
        if (
          state.isLoggedIn !== previous.isLoggedIn ||
          state.isCheckingAuth !== previous.isCheckingAuth
        )
          refresh();
      }),
      useTimetableStore.persist.onFinishHydration(() => refresh()),
    ];
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    // Defer initial widget snapshot so cold startup frames remain uncontested.
    refresh(1500);
    return () => {
      disposed = true;
      clearTimeout(timer);
      cancelIdle?.();
      unsubscribe.forEach((stop) => stop());
      appState.remove();
    };
  }, []);
}
