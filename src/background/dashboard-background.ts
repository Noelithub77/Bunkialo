import {
  DASHBOARD_BACKGROUND_INTERVAL_MINUTES,
  DASHBOARD_TASK_NAME,
} from "@/constants/dashboard";
import type { DashboardBackgroundActivity, DashboardBackgroundTaskAvailability } from "@/types";
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";

const notifyDevSyncResult = async (params: {
  success: boolean;
  upcomingCount: number;
  overdueCount: number;
  errorMessage?: string;
}): Promise<void> => {
  const [{ useSettingsStore }, { hasNotificationPermissions, sendImmediateNotification }] =
    await Promise.all([
      import("@/stores/settings-store"),
      import("@/utils/notifications"),
    ]);
  const { backgroundSyncActivityEnabled, devDashboardSyncEnabled } =
    useSettingsStore.getState();
  const shouldSendActivityAlert =
    backgroundSyncActivityEnabled || (__DEV__ && devDashboardSyncEnabled);

  if (!shouldSendActivityAlert) {
    return;
  }

  const hasPermission = await hasNotificationPermissions();
  if (!hasPermission) {
    return;
  }

  const title = params.success
    ? "Dashboard Background Sync"
    : "Dashboard Sync Failed";
  const body = params.success
    ? __DEV__ && devDashboardSyncEnabled
      ? `Task ran in background: ${params.upcomingCount} upcoming, ${params.overdueCount} overdue`
      : `Synced ${params.upcomingCount} upcoming, ${params.overdueCount} overdue`
    : `Sync failed${params.errorMessage ? `: ${params.errorMessage}` : ""}`;

  await sendImmediateNotification({ title, body });
};

const getBackgroundTaskAvailability = (
  status: BackgroundTask.BackgroundTaskStatus,
): DashboardBackgroundTaskAvailability => {
  if (status === BackgroundTask.BackgroundTaskStatus.Available) {
    return "available";
  }

  if (status === BackgroundTask.BackgroundTaskStatus.Restricted) {
    return "restricted";
  }

  return "unknown";
};

const updateBackgroundActivity = async (
  activity: Partial<DashboardBackgroundActivity>,
): Promise<void> => {
  const { useDashboardStore } = await import("@/stores/dashboard-store");
  useDashboardStore.getState().setBackgroundActivity(activity);
};

const recordBackgroundFailure = async (errorMessage?: string): Promise<void> => {
  const message = errorMessage ?? "Unknown background task error";
  const { useDashboardStore } = await import("@/stores/dashboard-store");
  const dashboardStore = useDashboardStore.getState();

  dashboardStore.addLog(`Background sync failed: ${message}`, "error");
  dashboardStore.setBackgroundActivity({
    lastAttemptAt: Date.now(),
    lastCompletedAt: Date.now(),
    lastError: message,
    lastResult: "failed",
    lastUpcomingCount: 0,
    lastOverdueCount: 0,
  });

  await notifyDevSyncResult({
    success: false,
    upcomingCount: 0,
    overdueCount: 0,
    errorMessage: message,
  });
};

const runDashboardBackgroundSync =
  async (): Promise<BackgroundTask.BackgroundTaskResult> => {
    const [{ useDashboardStore }, { useSettingsStore }, { useAttendanceStore }] =
      await Promise.all([
        import("@/stores/dashboard-store"),
        import("@/stores/settings-store"),
        import("@/stores/attendance-store"),
      ]);
    await Promise.all([
      useDashboardStore.persist.rehydrate(),
      useSettingsStore.persist.rehydrate(),
    ]);
    const dashboardStore = useDashboardStore.getState();
    const elapsed = Date.now() - (dashboardStore.lastSyncTime ?? 0);
    const interval = Math.max(15, useSettingsStore.getState().refreshIntervalMinutes) * 60000;
    const { hasDeadlineSoon, isClassCheckNow, syncLiveUpdates } = await import("@/services/live-updates");
    // Right before a countdown, ask the LMS again whether the work was submitted. Classes bring news too.
    const wait = hasDeadlineSoon() || (await isClassCheckNow()) ? Math.min(interval, 5 * 60000) : interval;
    if (dashboardStore.lastSyncTime !== null && elapsed >= 0 && elapsed < wait) return BackgroundTask.BackgroundTaskResult.Success;
    dashboardStore.setBackgroundActivity({
      lastAttemptAt: Date.now(),
      lastError: null,
    });

    const before = dashboardStore.upcomingEvents;
    const result = await dashboardStore.fetchDashboard({
      silent: true,
      source: "background",
    });

    if (result.ok) {
      await Promise.allSettled([
        syncLiveUpdates(),
        import("@/services/submitted-notice").then(({ announceSubmitted }) =>
          announceSubmitted(before, useDashboardStore.getState().upcomingEvents)),
        useAttendanceStore
          .getState()
          .fetchAttendance({ background: true, silent: true }),
      ]);
      dashboardStore.setBackgroundActivity({
        isRegistered: true,
        lastCompletedAt: Date.now(),
        lastError: null,
        lastOverdueCount: result.overdueCount,
        lastResult: "success",
        lastUpcomingCount: result.upcomingCount,
      });

      await notifyDevSyncResult({
        success: true,
        upcomingCount: result.upcomingCount,
        overdueCount: result.overdueCount,
      });

      return BackgroundTask.BackgroundTaskResult.Success;
    }

    await recordBackgroundFailure(result.error);

    return BackgroundTask.BackgroundTaskResult.Failed;
  };

TaskManager.defineTask(DASHBOARD_TASK_NAME, async () => {
  try {
    return await runDashboardBackgroundSync();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown background task error";
    await recordBackgroundFailure(message);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export const cancelAllScheduledNotifications = async (): Promise<void> => {
  const [{ cancelAllNotifications }, { clearDashboardNotificationState }] =
    await Promise.all([
      import("@/utils/notifications"),
      import("@/services/dashboard-notifications"),
    ]);
  await cancelAllNotifications();
  await clearDashboardNotificationState();
};

export const registerDashboardBackgroundTask = async (
  force = false,
): Promise<boolean> => {
  const isTaskManagerAvailable = await TaskManager.isAvailableAsync();
  if (!isTaskManagerAvailable) {
    await updateBackgroundActivity({
      availability: "restricted",
      isRegistered: false,
    });
    return false;
  }

  const status = await BackgroundTask.getStatusAsync();
  const availability = getBackgroundTaskAvailability(status);

  if (status !== BackgroundTask.BackgroundTaskStatus.Available) {
    await updateBackgroundActivity({ availability, isRegistered: false });
    return false;
  }

  const isRegistered =
    await TaskManager.isTaskRegisteredAsync(DASHBOARD_TASK_NAME);
  if (isRegistered && !force) {
    await updateBackgroundActivity({ availability, isRegistered: true });
    return true;
  }
  if (isRegistered) {
    await BackgroundTask.unregisterTaskAsync(DASHBOARD_TASK_NAME);
  }

  await BackgroundTask.registerTaskAsync(DASHBOARD_TASK_NAME, {
    minimumInterval: DASHBOARD_BACKGROUND_INTERVAL_MINUTES,
  });

  await updateBackgroundActivity({
    availability,
    isRegistered: true,
  });

  return true;
};

export const unregisterDashboardBackgroundTask = async (): Promise<void> => {
  const status = await BackgroundTask.getStatusAsync();
  const isRegistered =
    await TaskManager.isTaskRegisteredAsync(DASHBOARD_TASK_NAME);
  if (isRegistered) {
    await BackgroundTask.unregisterTaskAsync(DASHBOARD_TASK_NAME);
  }

  await updateBackgroundActivity({
    availability: getBackgroundTaskAvailability(status),
    isRegistered: false,
  });
};

export const syncDashboardBackgroundTask = async (): Promise<boolean> => {
  return registerDashboardBackgroundTask(false);
};

export const startBackgroundRefresh = (): void => {
  void syncDashboardBackgroundTask();
};

export const stopBackgroundRefresh = (): void => {
  void unregisterDashboardBackgroundTask();
};

export const restartBackgroundRefresh = (): void => {
  void registerDashboardBackgroundTask(true);
};
