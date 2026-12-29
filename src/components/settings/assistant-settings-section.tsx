import { AddAssistants } from "@/components/assistant/add-assistants";
import { WEB_APP_URL } from "@/constants/links";
import type { Colors } from "@/constants/theme";
import { CONNECT_ROUTE } from "@/utils/assistant-routes";
import { router } from "expo-router";
import { Linking } from "react-native";
import { RowDivider, SettingRow, SettingsGroup } from "./setting-row";

export function AssistantSettingsSection({ theme }: { theme: typeof Colors.light }) {
  // Assistants are allowed and removed on the website, which has its own sign-in.
  const manage = () => {
    if (process.env.EXPO_OS === "web") router.push(CONNECT_ROUTE);
    else void Linking.openURL(`${WEB_APP_URL}${CONNECT_ROUTE}`);
  };

  return (
    <SettingsGroup title="AI assistants" theme={theme}>
      <AddAssistants theme={theme} />
      <RowDivider theme={theme} />
      <SettingRow icon="people-outline" label="Connected assistants" onPress={manage} theme={theme} />
    </SettingsGroup>
  );
}
