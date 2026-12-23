import { syncDashboardBackgroundTask } from "@/background/dashboard-background";
import { syncWifixBackgroundTask } from "@/background/wifix-background";
import {
  CustomRemindersSection,
  DashboardSettingsSection,
  GeneralSettingsSection,
  SettingsFooter,
} from "@/components/settings";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import { SelectionModal } from "@/components/modals/selection-modal";
import { NOTIFICATION_TESTS, sendTestNotification, type NotificationTest } from "@/services/test-notifications";
import { Container } from "@/components/ui/container";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { haptic } from "@/utils/haptics";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useAuthStore } from "@/stores/auth-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useDashboardStore } from "@/stores/dashboard-store";
import { useSettingsStore } from "@/stores/settings-store";
import { useWifixStore } from "@/stores/wifix-store";
import { requestNotificationPermissionsWithExplanation } from "@/utils/notifications";
import { SheetIconButton } from "@/components/ui/popup-sheet";
import * as Application from "expo-application";
import Constants from "expo-constants";
import { copyText } from "@/utils/copy-text";
import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import type { ThemePreference } from "@/types";
import { AccountSettingsSection } from "@/components/settings/account-settings-section";
import { DeveloperSettingsSection } from "@/components/settings/developer-settings-section";
import { usePwaInstallStore } from "@/stores/pwa-install-store";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { getErrorMessage } from "@/utils/error-details";
import LiveUpdates from "@/utils/live-updates/native";

export default function SettingsScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const { username, logout } = useAuthStore();
  const { clearAttendance } = useAttendanceStore();
  const { resetToLms } = useBunkStore();
  const { backgroundActivity, logs, clearLogs } = useDashboardStore();
  const {
    backgroundSyncActivityEnabled,
    refreshIntervalMinutes,
    reminders,
    notificationsEnabled,
    toggleBackgroundSyncActivity,
    setRefreshInterval,
    addReminder,
    removeReminder,
    liveUpdatesEnabled,
    toggleNotifications,
    devDashboardSyncEnabled,
    setDevDashboardSyncEnabled,
    themePreference,
    setThemePreference,
  } = useSettingsStore();
  const {
    backgroundIntervalMinutes,
    setBackgroundIntervalMinutes,
    autoReconnectEnabled,
    setAutoReconnectEnabled,
  } = useWifixStore();

  const [newReminder, setNewReminder] = useState("");
  const [isTestingNotification, setIsTestingNotification] = useState(false);
  const [showTestModal, setShowTestModal] = useState(false);
  const pwaCanInstall = usePwaInstallStore((state) => state.canInstall);
  const pwaIsIos = usePwaInstallStore((state) => state.isIos);
  const pwaIsInstalled = usePwaInstallStore((state) => state.isInstalled);
  const requestPwaInstall = usePwaInstallStore(
    (state) => state.requestInstall,
  );

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showClearCacheModal, setShowClearCacheModal] = useState(false);
  const [showResetBunksModal, setShowResetBunksModal] = useState(false);
  const [showRefreshIntervalModal, setShowRefreshIntervalModal] =
    useState(false);
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [showWifixIntervalModal, setShowWifixIntervalModal] = useState(false);
  const [showNotificationPermissionModal, setShowNotificationPermissionModal] =
    useState(false);
  const [showLiveUpdatesSwitchModal, setShowLiveUpdatesSwitchModal] = useState(false);

  const expoConfig = Constants.expoConfig;
  const configBuildNumber =
    expoConfig?.ios?.buildNumber ??
    (expoConfig?.android?.versionCode
      ? String(expoConfig.android.versionCode)
      : null);
  const appVersion =
    Constants.appOwnership === "expo"
      ? (expoConfig?.version ?? Application.nativeApplicationVersion ?? "0.0.0")
      : (Application.nativeApplicationVersion ??
        expoConfig?.version ??
        "0.0.0");
  const buildVersion =
    Constants.appOwnership === "expo"
      ? (configBuildNumber ?? Application.nativeBuildVersion)
      : (Application.nativeBuildVersion ?? configBuildNumber);
  const showBuildVersion = Constants.appOwnership !== "expo" && !!buildVersion;

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const handleLogoutConfirm = async () => {
    setShowLogoutModal(false);
    await logout();
    router.replace("/login");
  };

  const handleClearCache = () => {
    setShowClearCacheModal(true);
  };

  const handleResetBunks = () => {
    setShowResetBunksModal(true);
  };

  const handleToggleLiveUpdates = async (enabled: boolean) => {
    const { setLiveUpdates } = await import("@/services/live-updates");
    const result = await setLiveUpdates(enabled);
    if (result === "no-permission") setShowNotificationPermissionModal(true);
    else if (result === "needs-switch") setShowLiveUpdatesSwitchModal(true);
  };

  const handleSetRefreshInterval = () => {
    setShowRefreshIntervalModal(true);
  };

  const handleSetWifixInterval = () => {
    setShowWifixIntervalModal(true);
  };

  const handleSetTheme = () => {
    setShowThemeModal(true);
  };

  const handleCopyLogs = async (): Promise<void> => {
    try {
      if (!logs.length) {
        Toast.show("No logs to copy");
        return;
      }
      const text = logs.slice().reverse().map(
        (log) => `[${new Date(log.timestamp).toISOString()}] [${log.type.toUpperCase()}] ${log.message}`,
      ).join("\n");
      if (!(await copyText(text))) throw new Error("Clipboard unavailable");
      Toast.show("Error logs copied", { type: "success" });
    } catch (error) {
      const message = getErrorMessage(error, "Could not copy logs.");
      useDashboardStore.getState().addLog(`Copy logs failed: ${message}`, "error");
      Toast.show("Could not copy logs", { type: "error" });
    }
  };

  const themeLabelMap: Record<ThemePreference, string> = {
    system: "System",
    light: "Light",
    dark: "Dark",
  };

  const handleAddReminder = () => {
    const mins = Number(newReminder);
    if (Number.isSafeInteger(mins) && mins > 0 && !reminders.includes(mins)) {
      addReminder(mins);
      haptic("success");
      setNewReminder("");
    }
  };

  const handleTestNotification = async (test: NotificationTest) => {
    setIsTestingNotification(true);
    try {
      if (!(await requestNotificationPermissionsWithExplanation())) {
        setShowNotificationPermissionModal(true);
        return;
      }
      await sendTestNotification(test);
      Toast.show("Test sent", { type: "success" });
    } catch {
      haptic("error");
      Toast.show("Could not send a test notification", { type: "error" });
    } finally {
      setIsTestingNotification(false);
    }
  };

  const handleRetryNotificationPermission = () => {
    setShowNotificationPermissionModal(false);
    setShowTestModal(true);
  };

  return (
    <Container>
      <KeyboardAwareScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        <View className="mx-auto w-full max-w-xl gap-6 px-4 pb-12 pt-3">
          <View className="flex-row items-center gap-3">
            <SheetIconButton icon="arrow-back" label="Back" onPress={() => router.back()} />
            <Text accessibilityRole="header" className="text-2xl font-semibold" style={{ color: theme.text }}>
              Settings
            </Text>
          </View>

          <AccountSettingsSection lmsUsername={username} theme={theme} />
          <DashboardSettingsSection
            isTestingNotification={isTestingNotification}
            liveUpdatesEnabled={liveUpdatesEnabled}
            notificationsEnabled={notificationsEnabled}
            onPressRefreshInterval={handleSetRefreshInterval}
            onTestNotification={() => setShowTestModal(true)}
            onToggleLiveUpdates={handleToggleLiveUpdates}
            onToggleNotifications={toggleNotifications}
            refreshIntervalMinutes={refreshIntervalMinutes}
            theme={theme}
          />

          <CustomRemindersSection
            newReminder={newReminder}
            onAddReminder={handleAddReminder}
            onChangeNewReminder={(text) => { if (/^\d*$/.test(text)) setNewReminder(text); }}
            onRemoveReminder={(minutes) => {
              removeReminder(minutes);
              haptic("selection");
            }}
            reminders={reminders}
            theme={theme}
          />

          <GeneralSettingsSection
            onInstallPwa={requestPwaInstall}
            onClearCache={handleClearCache}
            onLogout={handleLogout}
            onOpenCourseFeedback={() => router.push("/course-feedback")}
            onResetBunks={handleResetBunks}
            onSetTheme={handleSetTheme}
            theme={theme}
            themeLabel={themeLabelMap[themePreference]}
            showPwaInstall={
              process.env.EXPO_OS === "web" &&
              !pwaIsInstalled &&
              (pwaCanInstall || pwaIsIos)
            }
          />

          <DeveloperSettingsSection
            activity={backgroundActivity}
            autoReconnectEnabled={autoReconnectEnabled}
            backgroundIntervalMinutes={backgroundIntervalMinutes}
            backgroundSyncActivityEnabled={backgroundSyncActivityEnabled}
            devDashboardSyncEnabled={devDashboardSyncEnabled}
            logs={logs}
            theme={theme}
            onClearLogs={clearLogs}
            onCopyLogs={() => void handleCopyLogs()}
            onPressWifixInterval={handleSetWifixInterval}
            onToggleAutoReconnect={(enabled) => {
              setAutoReconnectEnabled(enabled);
              void syncWifixBackgroundTask();
            }}
            onToggleBackgroundActivity={toggleBackgroundSyncActivity}
            onToggleVerboseAlerts={setDevDashboardSyncEnabled}
          />

          <SettingsFooter
            appVersion={appVersion}
            buildVersion={buildVersion}
            showBuildVersion={showBuildVersion}
            theme={theme}
          />
        </View>
      </KeyboardAwareScrollView>

      <ConfirmModal
        visible={showLogoutModal}
        title="Log out?"
        message="You’ll need to sign in again on this device."
        confirmText="Log out"
        variant="destructive"
        icon="log-out-outline"
        onCancel={() => setShowLogoutModal(false)}
        onConfirm={handleLogoutConfirm}
      />

      <ConfirmModal
        visible={showClearCacheModal}
        title="Clear attendance cache?"
        message="Refresh attendance to load your records again."
        confirmText="Clear"
        variant="destructive"
        icon="trash-outline"
        onCancel={() => setShowClearCacheModal(false)}
        onConfirm={() => {
          setShowClearCacheModal(false);
          clearAttendance();
          haptic("action");
        }}
      />

      <ConfirmModal
        visible={showResetBunksModal}
        title="Reset Bunks?"
        message="Rebuild Bunks from cached attendance. This clears local edits, notes and duty leave on portal courses and resets hidden courses. Custom courses stay."
        confirmText="Reset"
        variant="destructive"
        icon="refresh-circle-outline"
        onCancel={() => setShowResetBunksModal(false)}
        onConfirm={() => {
          setShowResetBunksModal(false);
          resetToLms();
          haptic("action");
        }}
      />

      <SelectionModal
        visible={showRefreshIntervalModal}
        title="Refresh interval"
        selectedValue={refreshIntervalMinutes}
        icon="time-outline"
        options={[
          { label: "5 min", value: 5 },
          { label: "15 min", value: 15 },
          { label: "30 min", value: 30 },
          { label: "60 min", value: 60 },
        ]}
        onClose={() => setShowRefreshIntervalModal(false)}
        onSelect={(value) => {
          if (typeof value === "number") setRefreshInterval(value);
          void syncDashboardBackgroundTask();
        }}
      />

      <SelectionModal
        visible={showTestModal}
        title="Test notifications"
        icon="notifications-outline"
        options={NOTIFICATION_TESTS}
        onClose={() => setShowTestModal(false)}
        onSelect={(value) => {
          const test = NOTIFICATION_TESTS.find((option) => option.value === value);
          if (test) void handleTestNotification(test.value);
        }}
      />

      <SelectionModal
        visible={showThemeModal}
        title="Theme"
        icon="color-palette-outline"
        selectedValue={themePreference}
        options={[
          { label: "System", value: "system" },
          { label: "Light", value: "light" },
          { label: "Dark", value: "dark" },
        ]}
        onClose={() => setShowThemeModal(false)}
        onSelect={(value) => {
          if (value === "system" || value === "light" || value === "dark") {
            setThemePreference(value);
          }
        }}
      />

      <SelectionModal
        visible={showWifixIntervalModal}
        title="WiFix background login"
        selectedValue={backgroundIntervalMinutes}
        message="Choose how often WiFix attempts background login"
        icon="wifi"
        options={[
          { label: "30 min", value: 30 },
          { label: "60 min", value: 60 },
          { label: "120 min", value: 120 },
        ]}
        onClose={() => setShowWifixIntervalModal(false)}
        onSelect={(value) => {
          if (typeof value === "number") {
            setBackgroundIntervalMinutes(value);
            syncWifixBackgroundTask();
          }
        }}
      />

      <ConfirmModal
        visible={showNotificationPermissionModal}
        title="Allow notifications?"
        message="Allow notifications to get reminders for assignments and deadlines."
        confirmText="Try again"
        icon="notifications-outline"
        onCancel={() => setShowNotificationPermissionModal(false)}
        onConfirm={handleRetryNotificationPermission}
      />

      <ConfirmModal
        visible={showLiveUpdatesSwitchModal}
        title="One switch left"
        message="Turn on live updates on the next page, then come back."
        confirmText="Open settings"
        icon="timer-outline"
        onCancel={() => setShowLiveUpdatesSwitchModal(false)}
        onConfirm={() => {
          setShowLiveUpdatesSwitchModal(false);
          LiveUpdates?.openPromotionSettings();
        }}
      />
    </Container>
  );
}
