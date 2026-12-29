import { AssistantRows } from "@/components/assistant/assistant-rows";
import { WEB_APP_URL } from "@/constants/links";
import type { Colors } from "@/constants/theme";
import { CONNECT_ROUTE } from "@/utils/assistant-routes";
import { Linking } from "react-native";
import { RowDivider, SettingRow, SettingsGroup } from "./setting-row";

export function AssistantSettingsSection({ theme }: { theme: typeof Colors.light }) {
  return (
    <SettingsGroup title="AI assistants" theme={theme}>
      <AssistantRows theme={theme} />
      {process.env.EXPO_OS === "web" ? null : (
        <>
          <RowDivider theme={theme} />
          <SettingRow icon="people-outline" label="Connected assistants" onPress={() => void Linking.openURL(`${WEB_APP_URL}${CONNECT_ROUTE}`)} theme={theme} />
        </>
      )}
    </SettingsGroup>
  );
}
