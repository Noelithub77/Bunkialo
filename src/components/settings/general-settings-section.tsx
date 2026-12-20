import { Colors } from "@/constants/theme";
import { SettingRow } from "./setting-row";
import { Text, View } from "react-native";

type GeneralSettingsSectionProps = {
  isCheckingUpdate: boolean;
  onInstallPwa: () => void;
  onCheckForUpdates: () => void;
  onClearCache: () => void;
  onLogout: () => void;
  onOpenCourseFeedback: () => void;
  onResetBunks: () => void;
  onSetTheme: () => void;
  theme: typeof Colors.light;
  themeLabel: string;
  showPwaInstall: boolean;
};

export const GeneralSettingsSection = ({
  isCheckingUpdate,
  onInstallPwa,
  onCheckForUpdates,
  onClearCache,
  onLogout,
  onOpenCourseFeedback,
  onResetBunks,
  onSetTheme,
  theme,
  themeLabel,
  showPwaInstall,
}: GeneralSettingsSectionProps) => (
  <>
    <Text
      className="mt-6 mb-2 ml-1 text-xs font-semibold"
      style={{ color: theme.textSecondary }}
    >
      General
    </Text>
    <View
      className="overflow-hidden rounded-2xl border"
      style={{ backgroundColor: theme.sheet, borderColor: theme.sheetBorder }}
    >
      <SettingRow
        icon="color-palette-outline"
        label={`Theme: ${themeLabel}`}
        onPress={onSetTheme}
        theme={theme}
      />
      <View
        className="h-px"
        style={{ marginLeft: 48, backgroundColor: theme.border }}
      />
      <SettingRow
        icon="chatbox-ellipses-outline"
        label="Course feedback"
        onPress={onOpenCourseFeedback}
        theme={theme}
      />
      <View
        className="h-px"
        style={{ marginLeft: 48, backgroundColor: theme.border }}
      />
      <SettingRow
        icon="cloud-download-outline"
        label="Check for updates"
        onPress={onCheckForUpdates}
        loading={isCheckingUpdate}
        theme={theme}
      />
      {showPwaInstall ? (
        <>
          <View
            className="h-px"
            style={{ marginLeft: 48, backgroundColor: theme.border }}
          />
          <SettingRow
            icon="download-outline"
            label="Install Bunkialo"
            onPress={onInstallPwa}
            theme={theme}
          />
        </>
      ) : null}
      <View
        className="h-px"
        style={{ marginLeft: 48, backgroundColor: theme.border }}
      />
      <SettingRow
        icon="trash-outline"
        label="Clear cache"
        onPress={onClearCache}
        theme={theme}
      />
      <View
        className="h-px"
        style={{ marginLeft: 48, backgroundColor: theme.border }}
      />
      <SettingRow
        icon="refresh-circle-outline"
        label="Reset Bunks to LMS"
        onPress={onResetBunks}
        theme={theme}
      />
      <View
        className="h-px"
        style={{ marginLeft: 48, backgroundColor: theme.border }}
      />
      <SettingRow
        icon="log-out-outline"
        label="Logout"
        onPress={onLogout}
        danger
        theme={theme}
      />
    </View>
  </>
);
