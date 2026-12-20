import { Colors } from "@/constants/theme";
import { Switch } from "react-native";
import { SettingRow, RowDivider, SettingsGroup } from "./setting-row";

type WifixSettingsSectionProps = {
  autoReconnectEnabled: boolean;
  backgroundIntervalMinutes: number;
  onPressBackgroundInterval: () => void;
  onToggleAutoReconnect: (enabled: boolean) => void;
  theme: typeof Colors.light;
};

export function WifixReconnectRow({
  autoReconnectEnabled,
  onToggleAutoReconnect,
  theme,
  icon = "wifi",
}: Pick<WifixSettingsSectionProps, "autoReconnectEnabled" | "onToggleAutoReconnect" | "theme"> & {
  icon?: "wifi" | "sync-outline";
}) {
  return (
    <SettingRow
      icon={icon}
      label="Auto reconnect"
      theme={theme}
      rightElement={
        <Switch
          accessibilityLabel="Auto reconnect"
          value={autoReconnectEnabled}
          onValueChange={onToggleAutoReconnect}
          trackColor={{
            false: theme.border,
            true: theme.amberInk,
          }}
          thumbColor={autoReconnectEnabled ? theme.background : Colors.white}
        />
      }
    />
  );
}

export const WifixSettingsSection = ({
  autoReconnectEnabled,
  backgroundIntervalMinutes,
  onPressBackgroundInterval,
  onToggleAutoReconnect,
  theme,
}: WifixSettingsSectionProps) => (
  <SettingsGroup title="WiFix" theme={theme}>
    <WifixReconnectRow
      autoReconnectEnabled={autoReconnectEnabled}
      onToggleAutoReconnect={onToggleAutoReconnect}
      theme={theme}
    />
    <RowDivider theme={theme} />
    <SettingRow
      icon="time-outline"
      label="Background login"
      value={`${backgroundIntervalMinutes} min`}
      onPress={onPressBackgroundInterval}
      theme={theme}
    />
  </SettingsGroup>
);
