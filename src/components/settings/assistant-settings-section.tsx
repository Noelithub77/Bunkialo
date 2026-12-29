import { Toast } from "@/components/shared/ui/molecules/toast";
import { WEB_APP_URL } from "@/constants/links";
import type { Colors } from "@/constants/theme";
import { ADD_TO_CLAUDE_URL, CONNECT_ROUTE, MCP_ADDRESS } from "@/utils/assistant-routes";
import { copyText } from "@/utils/copy-text";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Linking } from "react-native";
import { RowDivider, SettingRow, SettingsGroup } from "./setting-row";

export function AssistantSettingsSection({ theme }: { theme: typeof Colors.light }) {
  const copyAddress = async () => {
    if (await copyText(MCP_ADDRESS)) Toast.show("Copied", { type: "success" });
  };
  // Assistants are allowed and removed on the website, which has its own sign-in.
  const manage = () => {
    if (process.env.EXPO_OS === "web") router.push(CONNECT_ROUTE);
    else void Linking.openURL(`${WEB_APP_URL}${CONNECT_ROUTE}`);
  };

  return (
    <SettingsGroup title="AI assistants" theme={theme}>
      <SettingRow icon="sparkles-outline" label="Add to Claude" onPress={() => void Linking.openURL(ADD_TO_CLAUDE_URL)} theme={theme} />
      <RowDivider theme={theme} />
      <SettingRow
        icon="link-outline"
        label="MCP address"
        detail={MCP_ADDRESS.replace("https://", "")}
        onPress={() => void copyAddress()}
        rightElement={<Ionicons name="copy-outline" size={16} color={theme.textSecondary} />}
        theme={theme}
      />
      <RowDivider theme={theme} />
      <SettingRow icon="people-outline" label="Connected assistants" onPress={manage} theme={theme} />
    </SettingsGroup>
  );
}
