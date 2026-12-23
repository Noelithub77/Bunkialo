import LiveUpdates from "@/utils/live-updates/native";
import { Colors } from "@/constants/theme";
import { Platform, Switch } from "react-native";
import { openBatterySettings } from "@/utils/battery-settings";
import { SettingRow, RowDivider, SettingsGroup } from "./setting-row";

type DashboardSettingsSectionProps = {
  isTestingNotification: boolean;
  liveUpdatesEnabled: boolean;
  notificationsEnabled: boolean;
  onPressLiveUpdates: () => void;
  onPressRefreshInterval: () => void;
  onTestNotification: () => void;
  onToggleLiveUpdates: (enabled: boolean) => void;
  onToggleNotifications: (enabled: boolean) => void;
  refreshIntervalMinutes: number;
  theme: typeof Colors.light;
};

export const DashboardSettingsSection = ({
  isTestingNotification,
  liveUpdatesEnabled,
  notificationsEnabled,
  onPressLiveUpdates,
  onPressRefreshInterval,
  onTestNotification,
  onToggleLiveUpdates,
  onToggleNotifications,
  refreshIntervalMinutes,
  theme,
}: DashboardSettingsSectionProps) => (
  <SettingsGroup title="Dashboard" theme={theme}>
    <SettingRow
      icon="time-outline"
      label="Refresh interval"
      value={`${refreshIntervalMinutes} min`}
      onPress={onPressRefreshInterval}
      theme={theme}
    />
    <RowDivider theme={theme} />
    <SettingRow
      icon="notifications-outline"
      label="Notifications"
      theme={theme}
      rightElement={
        <Switch
          accessibilityLabel="Notifications"
          value={notificationsEnabled}
          onValueChange={onToggleNotifications}
          trackColor={{
            false: theme.border,
            true: theme.amberInk,
          }}
          thumbColor={notificationsEnabled ? theme.background : Colors.white}
        />
      }
    />
    <RowDivider theme={theme} />
    {LiveUpdates && (<>
      <SettingRow
        icon="timer-outline"
        label="Live class bar"
        onPress={notificationsEnabled ? onPressLiveUpdates : undefined}
        theme={theme}
        rightElement={
          <Switch
            accessibilityLabel="Live class bar"
            value={liveUpdatesEnabled && notificationsEnabled}
            disabled={!notificationsEnabled}
            onValueChange={onToggleLiveUpdates}
            trackColor={{ false: theme.border, true: theme.amberInk }}
            thumbColor={liveUpdatesEnabled && notificationsEnabled ? theme.background : Colors.white}
          />
        }
      />
      <RowDivider theme={theme} />
    </>)}
    {Platform.OS === "android" && (<>
      <SettingRow icon="battery-half-outline" label="Battery" onPress={() => void openBatterySettings()} theme={theme} />
      <RowDivider theme={theme} />
    </>)}
    <SettingRow
      icon="paper-plane-outline"
      label="Test notifications"
      onPress={onTestNotification}
      loading={isTestingNotification}
      theme={theme}
    />
  </SettingsGroup>
);
