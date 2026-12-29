import { AssistantRows } from "@/components/assistant/assistant-rows";
import type { Colors } from "@/constants/theme";
import { SettingsGroup } from "./setting-row";

export function AssistantSettingsSection({ theme }: { theme: typeof Colors.light }) {
  return (
    <SettingsGroup title="AI assistants" theme={theme}>
      <AssistantRows theme={theme} />
    </SettingsGroup>
  );
}
