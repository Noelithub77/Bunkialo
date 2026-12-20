import { LogsSection } from "@/components/shared/logs-section";
import { CourseLinkSettingsSection } from "@/components/settings/course-link-settings-section";
import { Colors } from "@/constants/theme";
import type { DashboardBackgroundActivity, DashboardLog } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { LayoutAnimation, Pressable, Switch, Text } from "react-native";
import { BackgroundSyncStatusCard } from "./background-sync-status-card";
import { RowDivider, SettingRow, SettingsGroup } from "./setting-row";
import { WifixSettingsSection } from "./wifix-settings-section";

interface DeveloperSettingsSectionProps {
  activity: DashboardBackgroundActivity;
  autoReconnectEnabled: boolean;
  backgroundIntervalMinutes: number;
  backgroundSyncActivityEnabled: boolean;
  devDashboardSyncEnabled: boolean;
  logs: DashboardLog[];
  theme: typeof Colors.light;
  onClearLogs: () => void;
  onCopyLogs: () => void;
  onPressWifixInterval: () => void;
  onToggleAutoReconnect: (enabled: boolean) => void;
  onToggleBackgroundActivity: (enabled: boolean) => void;
  onToggleVerboseAlerts: (enabled: boolean) => void;
}

export function DeveloperSettingsSection({
  activity,
  autoReconnectEnabled,
  backgroundIntervalMinutes,
  backgroundSyncActivityEnabled,
  devDashboardSyncEnabled,
  logs,
  theme,
  onClearLogs,
  onCopyLogs,
  onPressWifixInterval,
  onToggleAutoReconnect,
  onToggleBackgroundActivity,
  onToggleVerboseAlerts,
}: DeveloperSettingsSectionProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setExpanded((value) => !value);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        className="min-h-11 flex-row items-center gap-2 px-4"
      >
        <Ionicons
          name={expanded ? "chevron-down" : "chevron-forward"}
          size={14}
          color={theme.textSecondary}
        />
        <Text
          className="text-sm font-semibold"
          style={{ color: theme.textSecondary }}
        >
          Developer
        </Text>
      </Pressable>

      {expanded ? (
        <>
          <SettingsGroup theme={theme}>
            <SettingRow
              icon="pulse-outline"
              label="Sync activity alerts"
              theme={theme}
              rightElement={
                <Switch
                  accessibilityLabel="Sync activity alerts"
                  value={backgroundSyncActivityEnabled}
                  onValueChange={onToggleBackgroundActivity}
                  trackColor={{ false: theme.border, true: theme.amberInk }}
                  thumbColor={backgroundSyncActivityEnabled ? theme.background : Colors.white}
                />
              }
            />
            <RowDivider theme={theme} />
            <SettingRow
              icon="bug-outline"
              label="Verbose alerts"
              theme={theme}
              rightElement={
                <Switch
                  accessibilityLabel="Verbose alerts"
                  value={devDashboardSyncEnabled}
                  onValueChange={onToggleVerboseAlerts}
                  trackColor={{ false: theme.border, true: theme.amberInk }}
                  thumbColor={devDashboardSyncEnabled ? theme.background : Colors.white}
                />
              }
            />
          </SettingsGroup>
          <BackgroundSyncStatusCard activity={activity} theme={theme} />
          {process.env.EXPO_OS !== "web" ? (
            <WifixSettingsSection
              autoReconnectEnabled={autoReconnectEnabled}
              backgroundIntervalMinutes={backgroundIntervalMinutes}
              onPressBackgroundInterval={onPressWifixInterval}
              onToggleAutoReconnect={onToggleAutoReconnect}
              theme={theme}
            />
          ) : null}
          <CourseLinkSettingsSection theme={theme} />
          <Text
            className="ml-4 text-sm font-semibold"
            style={{ color: theme.textSecondary }}
          >
            Logs
          </Text>
          <LogsSection logs={logs} onClear={onClearLogs} onCopy={onCopyLogs} />
        </>
      ) : null}
    </>
  );
}
