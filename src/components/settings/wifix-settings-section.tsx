import { Colors } from "@/constants/theme";
import { Switch } from "react-native";
import { SettingRow, SettingsGroup } from "./setting-row";

type WifixSettingsSectionProps = {
  autoReconnectEnabled: boolean;
  onToggleAutoReconnect: (enabled: boolean) => void;
  theme: typeof Colors.light;
};

function SwitchRow({ label, icon, on, onToggle, theme }: {
  label: string;
  icon: "wifi" | "sync-outline" | "notifications-outline";
  on: boolean;
  onToggle: (on: boolean) => void;
  theme: typeof Colors.light;
}) {
  return (
    <SettingRow
      icon={icon}
      label={label}
      theme={theme}
      rightElement={
        <Switch
          accessibilityLabel={label}
          value={on}
          onValueChange={onToggle}
          trackColor={{ false: theme.border, true: theme.amberInk }}
          thumbColor={on ? theme.background : Colors.white}
        />
      }
    />
  );
}

export function WifixReconnectRow({
  autoReconnectEnabled,
  onToggleAutoReconnect,
  theme,
  icon = "wifi",
}: WifixSettingsSectionProps & {
  icon?: "wifi" | "sync-outline";
}) {
  return <SwitchRow label="Auto reconnect" icon={icon} on={autoReconnectEnabled} onToggle={onToggleAutoReconnect} theme={theme} />;
}

export function WifixNoticeRow({ on, onToggle, theme }: { on: boolean; onToggle: (on: boolean) => void; theme: typeof Colors.light }) {
  return <SwitchRow label="Sign-in notification" icon="notifications-outline" on={on} onToggle={onToggle} theme={theme} />;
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
