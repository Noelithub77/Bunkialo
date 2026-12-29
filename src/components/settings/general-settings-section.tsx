import type { Colors } from "@/constants/theme";
import { CONNECT_ROUTE } from "@/utils/assistant-routes";
import { DESKTOP_PAIRING_ROUTE } from "@/services/desktop-pairing";
import { router } from "expo-router";
import { RowDivider, SettingRow, SettingsGroup } from "./setting-row";
import { UpdateRow } from "./update-row";

type GeneralSettingsSectionProps = {
  onInstallPwa: () => void;
  onClearCache: () => void;
  onLogout: () => void;
  onOpenCourseFeedback: () => void;
  onResetBunks: () => void;
  onSetTheme: () => void;
  theme: typeof Colors.light;
  themeLabel: string;
  showPwaInstall: boolean;
};

export function GeneralSettingsSection({
  onInstallPwa, onClearCache, onLogout, onOpenCourseFeedback, onResetBunks,
  onSetTheme, theme, themeLabel, showPwaInstall,
}: GeneralSettingsSectionProps) {
  return (
    <>
      <SettingsGroup title="App" theme={theme}>
        <SettingRow icon="color-palette-outline" label="Theme" value={themeLabel} onPress={onSetTheme} theme={theme} />
        {process.env.EXPO_OS === "android" && <UpdateRow theme={theme} />}
        {showPwaInstall && (
          <>
            <RowDivider theme={theme} />
            <SettingRow icon="download-outline" label="Install Bunkialo" onPress={onInstallPwa} theme={theme} />
          </>
        )}
        <RowDivider theme={theme} />
        {process.env.EXPO_OS === "web" && (
          <>
            <SettingRow icon="sparkles-outline" label="AI assistants" onPress={() => router.push(CONNECT_ROUTE)} theme={theme} />
            <RowDivider theme={theme} />
          </>
        )}
        <SettingRow icon="desktop-outline" label="Pair desktop" value="Omarchy" onPress={() => router.push(DESKTOP_PAIRING_ROUTE)} theme={theme} />
        <RowDivider theme={theme} />
        <SettingRow icon="chatbox-ellipses-outline" label="Course feedback" onPress={onOpenCourseFeedback} theme={theme} />
      </SettingsGroup>
      <SettingsGroup title="Data and access" theme={theme}>
        <SettingRow icon="trash-outline" label="Clear attendance cache" onPress={onClearCache} theme={theme} />
        <RowDivider theme={theme} />
        <SettingRow icon="refresh-circle-outline" label="Reset Bunks" onPress={onResetBunks} theme={theme} />
        <RowDivider theme={theme} />
        <SettingRow icon="log-out-outline" label="Log out" onPress={onLogout} danger theme={theme} />
      </SettingsGroup>
    </>
  );
}
