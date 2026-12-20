import { PORTAL_BACKGROUND_INTERVAL_MINUTES } from "@/constants/portal-notifications";
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";

const WIFIX_TASK_NAME = "wifix-background-login";

const runWifixLogin =
  async (): Promise<BackgroundTask.BackgroundTaskResult> => {
    const [{ useWifixStore }, { wifixLogger }, { getCredentials }, wifixService] =
      await Promise.all([
        import("@/stores/wifix-store"),
        import("@/utils/wifix-logger"),
        import("@/services/auth/lms-auth"),
        import("@/services/wifix"),
      ]);
    await useWifixStore.persist.rehydrate();
    const { autoReconnectEnabled, portalBaseUrl, portalSource, manualPortalUrl } =
      useWifixStore.getState();

    if (!autoReconnectEnabled) {
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    // Expo shares one worker across tasks. Keep its cadence at 15 minutes,
    // and honor the WiFix preference inside its handler instead.
    const settings = useWifixStore.getState();
    if (settings.lastBackgroundCheckAt !== null && Date.now() - settings.lastBackgroundCheckAt < Math.max(15, settings.backgroundIntervalMinutes) * 60000) return BackgroundTask.BackgroundTaskResult.Success;
    useWifixStore.setState({ lastBackgroundCheckAt: Date.now() });
    wifixLogger.info("Background task: Starting auto-reconnect check");

    const credentials = await getCredentials();
    if (!credentials) {
      wifixLogger.error("Background task: No credentials found");
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    wifixLogger.info("Background task: Checking connectivity");
    const connectivity = await wifixService.checkConnectivity();
    if (connectivity.state === "online") {
      wifixLogger.success("Background task: Already online");
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    if (!wifixService.isRecognizedCampusPortal(connectivity)) {
      wifixLogger.info("Background task: Campus captive portal not detected");
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    wifixLogger.info("Background task: Attempting login");
    const selection = wifixService.resolvePortalSelection({
      detectedPortalUrl: connectivity.portalUrl,
      detectedPortalBaseUrl: connectivity.portalBaseUrl,
      manualPortalUrl,
      portalSource,
    });

    const loginResult = await wifixService.loginToCaptivePortal({
      username: credentials.username,
      password: credentials.password,
      portalUrl: selection.portalUrl,
      portalBaseUrl: selection.portalBaseUrl ?? portalBaseUrl,
    });

    if (!loginResult.success) {
      wifixLogger.error("Background task: Login failed");
      return BackgroundTask.BackgroundTaskResult.Failed;
    }

    wifixLogger.info("Background task: Verifying connection");
    const verification = await wifixService.verifyPortalLogin();
    if (verification.state === "online") {
      wifixLogger.success("Background task: Successfully reconnected");
      return BackgroundTask.BackgroundTaskResult.Success;
    } else {
      wifixLogger.error("Background task: Verification failed");
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  };

TaskManager.defineTask(WIFIX_TASK_NAME, async () => {
  try {
    return await runWifixLogin();
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export const registerWifixBackgroundTask = async (
  _intervalMinutes: number,
  force = false,
): Promise<boolean> => {
  const status = await BackgroundTask.getStatusAsync();
  if (status !== BackgroundTask.BackgroundTaskStatus.Available) {
    return false;
  }

  const isRegistered = await TaskManager.isTaskRegisteredAsync(WIFIX_TASK_NAME);
  if (isRegistered && !force) {
    return true;
  }
  if (isRegistered) {
    await BackgroundTask.unregisterTaskAsync(WIFIX_TASK_NAME);
  }

  await BackgroundTask.registerTaskAsync(WIFIX_TASK_NAME, {
    minimumInterval: PORTAL_BACKGROUND_INTERVAL_MINUTES,
  });

  return true;
};

export const unregisterWifixBackgroundTask = async (): Promise<void> => {
  const isRegistered = await TaskManager.isTaskRegisteredAsync(WIFIX_TASK_NAME);
  if (isRegistered) {
    await BackgroundTask.unregisterTaskAsync(WIFIX_TASK_NAME);
  }
};

export const syncWifixBackgroundTask = async (): Promise<void> => {
  const { useWifixStore } = await import("@/stores/wifix-store");
  const { autoReconnectEnabled, backgroundIntervalMinutes } =
    useWifixStore.getState();

  if (!autoReconnectEnabled) {
    await unregisterWifixBackgroundTask();
    return;
  }

  await registerWifixBackgroundTask(backgroundIntervalMinutes);
};

export const getWifixTaskName = (): string => WIFIX_TASK_NAME;
