import { Colors } from "@/constants/theme";
import { Switch } from "react-native";
import { SettingRow, SettingsGroup } from "./setting-row";

type WifixSettingsSectionProps = {
  autoReconnectEnabled: boolean;
  onToggleAutoReconnect: (enabled: boolean) => void;
  theme: typeof Colors.light;
};

export function WifixReconnectRow({
  autoReconnectEnabled,
  onToggleAutoReconnect,
  theme,
  icon = "wifi",
}: WifixSettingsSectionProps & {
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
  onToggleAutoReconnect,
  theme,
}: WifixSettingsSectionProps) => (
  <SettingsGroup title="WiFix" theme={theme}>
    <WifixReconnectRow
      autoReconnectEnabled={autoReconnectEnabled}
      onToggleAutoReconnect={onToggleAutoReconnect}
      theme={theme}
    />
  </SettingsGroup>
);
