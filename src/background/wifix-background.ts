import { PORTAL_BACKGROUND_INTERVAL_MINUTES } from "@/constants/portal-notifications";
import { wifixEngine } from "@/services/wifix/native";
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";

const WIFIX_TASK_NAME = "wifix-background-login";

const readChoices = async () => {
  const { useWifixStore } = await import("@/stores/wifix-store");
  await useWifixStore.persist.rehydrate();
  return useWifixStore.getState();
};

// Only 2.0.0 and earlier run this. Later builds are woken by Android when Wi-Fi asks for a sign-in.
TaskManager.defineTask(WIFIX_TASK_NAME, async () => {
  try {
    if (!wifixEngine && (await readChoices()).autoReconnectEnabled) {
      const { runWifix } = await import("@/services/wifix");
      await runWifix("auto");
    }
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

const setPolling = async (on: boolean): Promise<void> => {
  const registered = await TaskManager.isTaskRegisteredAsync(WIFIX_TASK_NAME);
  if (on === registered) return;
  if (!on) {
    await BackgroundTask.unregisterTaskAsync(WIFIX_TASK_NAME);
    return;
  }
  if ((await BackgroundTask.getStatusAsync()) !== BackgroundTask.BackgroundTaskStatus.Available) return;
  await BackgroundTask.registerTaskAsync(WIFIX_TASK_NAME, {
    minimumInterval: PORTAL_BACKGROUND_INTERVAL_MINUTES,
  });
};

/** Gives WiFix the campus login and the choices for auto reconnect and its notification. */
export const syncWifix = async (): Promise<void> => {
  const { getCredentials } = await import("@/services/auth/lms-auth");
  const [{ autoReconnectEnabled: auto, signInNoticeEnabled }, credentials] = await Promise.all([readChoices(), getCredentials()]);
  await wifixEngine?.setNotices?.(signInNoticeEnabled);
  await wifixEngine?.configure(credentials?.username ?? null, credentials?.password ?? null, auto);
  await setPolling(auto && !wifixEngine);
};

/** Forgets the campus login. */
export const stopWifix = async (): Promise<void> => {
  await wifixEngine?.configure(null, null, false);
  await setPolling(false);
};
