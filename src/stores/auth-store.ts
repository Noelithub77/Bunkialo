import { create } from "zustand";
import * as lmsAuth from "@/services/auth/lms-auth";
import type { AuthState } from "@/types";
import { scheduleIdleTask } from "@/utils/scheduling";

const isNetworkError = (error: unknown): boolean => {
  if (typeof error === "object" && error !== null && "isAxiosError" in error) {
    const axiosErr = error as {
      isAxiosError?: boolean;
      code?: string;
      response?: unknown;
    };
    if (axiosErr.isAxiosError) {
      if (axiosErr.code === "ERR_NETWORK" || axiosErr.code === "ECONNABORTED") {
        return true;
      }
      return !axiosErr.response;
    }
  }
  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    return (
      message.includes("network") ||
      message.includes("timeout") ||
      message.includes("failed to fetch")
    );
  }
  return false;
};

interface AuthActions {
  login: (username: string, password: string) => Promise<boolean>;
  completeLogin: (username: string) => void;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  setError: (error: string | null) => void;
  setOffline: (isOffline: boolean) => void;
}

const readInitialCredentialsSync = (): {
  resolved: boolean;
  username: string | null;
} => {
  if (typeof lmsAuth.getCredentialsSync !== "function") {
    return { resolved: false, username: null };
  }
  try {
    const credentials = lmsAuth.getCredentialsSync();
    return {
      resolved: true,
      username: credentials?.username ?? null,
    };
  } catch {
    return { resolved: false, username: null };
  }
};

const initialCredentials = readInitialCredentialsSync();

const startWifix = async (): Promise<void> => {
  try {
    const { syncWifix } = await import("@/background/wifix-background");
    await syncWifix();
  } catch (error) {
    console.error("Failed to start WiFix", error);
  }
};

export const useAuthStore = create<AuthState & AuthActions>((set) => ({
  isLoggedIn: Boolean(initialCredentials.username),
  isLoading: false,
  isCheckingAuth: !initialCredentials.resolved,
  isOffline: false,
  username: initialCredentials.username,
  error: null,

  completeLogin: (username) => {
    set({
      isLoggedIn: true,
      username,
      isLoading: false,
      isCheckingAuth: false,
      isOffline: false,
      error: null,
    });
    void startWifix();
  },

  login: async (username, password) => {
    set({ isLoading: true, error: null, isOffline: false });
    try {
      const { login: loginProvider } = await import("@/services/auth/login");
      const result = await loginProvider({
        provider: "lms",
        mode: "password",
        username,
        password,
      });
      const success = result.status === "success";
      if (success) {
        set({
          isLoggedIn: true,
          username,
          isLoading: false,
          isOffline: false,
        });
        try {
          const { syncDashboardBackgroundTask } = await import(
            "@/background/dashboard-background"
          );
          await syncDashboardBackgroundTask();
        } catch (error) {
          console.error("Failed to start dashboard background task", error);
        }
        await startWifix();
        return true;
      }
      set({
        error: "Invalid credentials",
        isLoading: false,
        isOffline: false,
      });
      return false;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Login failed";
      set({ error: message, isLoading: false, isOffline: false });
      return false;
    }
  },

  logout: async () => {
    set({ isLoading: true, error: null, isOffline: false });
    try {
      const [
        dashboardBg,
        wifixBg,
        attendanceAuth,
        attendanceStoreMod,
        attendanceUiStoreMod,
        bunkStoreMod,
        dashboardStoreMod,
        facultyStoreMod,
        lmsResourcesStoreMod,
        assignmentStoreMod,
        assignmentShareStoreMod,
        timetableStoreMod,
        courseLinkStoreMod,
        portalNotificationStoreMod,
        leaveStoreMod,
        contactsStoreMod,
        rewindStoreMod,
        popupStoreMod,
      ] = await Promise.all([
        import("@/background/dashboard-background"),
        import("@/background/wifix-background"),
        import("@/services/auth/attendance-auth"),
        import("@/stores/attendance-store"),
        import("@/stores/attendance-ui-store"),
        import("@/stores/bunk-store"),
        import("@/stores/dashboard-store"),
        import("@/stores/faculty-store"),
        import("@/stores/lms-resources-store"),
        import("@/stores/assignment-store"),
        import("@/stores/assignment-share-store"),
        import("@/stores/timetable-store"),
        import("@/stores/course-link-store"),
        import("@/stores/portal-notification-store"),
        import("@/stores/leave-store"),
        import("@/stores/portal-contacts-store"),
        import("@/stores/rewind-store"),
        import("@/stores/popup-store"),
      ]);

      dashboardBg.stopBackgroundRefresh();
      try {
        await dashboardBg.cancelAllScheduledNotifications();
      } catch (error) {
        console.error("Failed to cancel notifications during logout", error);
      }
      try {
        await wifixBg.stopWifix();
      } catch (error) {
        console.error("Failed to stop WiFix", error);
      }

      attendanceStoreMod.useAttendanceStore.getState().clearAttendance();
      bunkStoreMod.useBunkStore.getState().clearBunks();
      const dashboardState = dashboardStoreMod.useDashboardStore.getState();
      dashboardState.clearDashboard();
      dashboardState.clearLogs();
      timetableStoreMod.useTimetableStore.getState().clearTimetable();
      facultyStoreMod.useFacultyStore.getState().clearRecentSearches();
      lmsResourcesStoreMod.useLmsResourcesStore.getState().clearCourseResources();
      assignmentStoreMod.useAssignmentStore.getState().clearAssignmentCache();
      assignmentShareStoreMod.useAssignmentShareStore.getState().clearSharedFiles();
      attendanceUiStoreMod.useAttendanceUIStore.getState().resetUI();
      leaveStoreMod.useLeaveStore.getState().clear();
      contactsStoreMod.usePortalContactsStore.getState().clear();
      rewindStoreMod.useRewindStore.getState().clear();
      // The next account may need its own attendance login.
      popupStoreMod.usePopupStore.getState().forgetSeen("attendance-login");

      courseLinkStoreMod.useCourseLinkStore.getState().clearCourseLinks();
      portalNotificationStoreMod.usePortalNotificationStore
        .getState()
        .clearPortalNotifications();
      await Promise.allSettled([
        lmsAuth.logout(),
        attendanceAuth.logoutFromAttendancePortal(),
      ]);
    } catch (error) {
      console.error("Logout failed", error);
    } finally {
      set({
        isLoggedIn: false,
        username: null,
        isLoading: false,
        isCheckingAuth: false,
        error: null,
        isOffline: false,
      });
    }
  },

  checkAuth: async () => {
    const syncCredentials = readInitialCredentialsSync();
    let username: string | null = null;

    if (syncCredentials.resolved) {
      username = syncCredentials.username;
    } else {
      set({ isCheckingAuth: true, error: null, isOffline: false });
      try {
        const credentials = await lmsAuth.getCredentials();
        username = credentials?.username ?? null;
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to read credentials";
        set({
          isLoggedIn: false,
          username: null,
          isCheckingAuth: false,
          error: message,
          isOffline: false,
        });
        return;
      }
    }

    if (!username) {
      set({
        isLoggedIn: false,
        username: null,
        isCheckingAuth: false,
        isOffline: false,
      });
      return;
    }

    // Optimistic UI: show cached data while auth refreshes in background.
    set({
      isLoggedIn: true,
      username,
      isCheckingAuth: false,
      isOffline: false,
      error: null,
    });

    // Background session validation / re-auth.
    scheduleIdleTask(() => {
      void (async () => {
        // Before the LMS answers: on Wi-Fi that needs a sign-in it cannot.
        await startWifix();
        try {
          const success = await lmsAuth.tryAutoLogin();
          if (!success) {
            set({
              isLoggedIn: false,
              username: null,
              isOffline: false,
            });
            return;
          }

          set({ isOffline: false });
          if (process.env.EXPO_OS !== "web") {
            try {
              const { syncDashboardBackgroundTask } = await import(
                "@/background/dashboard-background"
              );
              await syncDashboardBackgroundTask();
            } catch (error) {
              console.error("Failed to start dashboard background task", error);
            }
          }
        } catch (error) {
          if (isNetworkError(error)) {
            set({ isOffline: true });
            return;
          }

          const message =
            error instanceof Error ? error.message : "Auto-login failed";
          set({
            isLoggedIn: false,
            username: null,
            error: message,
            isOffline: false,
          });
        }
      })();
    }, { timeoutMs: 350 });
  },

  setError: (error) => set({ error }),
  setOffline: (isOffline) => set({ isOffline }),
}));
