import { Text } from "@/components/ui/text";
import type { Colors } from "@/constants/theme";
import { Pressable, View } from "react-native";
import { addToChatGpt, addToClaude, AssistantLogo } from "./assistant-links";

type Theme = typeof Colors.light;

function AddRow({ name, detail, logo, ink, glow, onAdd, theme }: {
  name: string;
  detail?: string;
  logo: "claude" | "chatgpt";
  ink: string;
  glow: string;
  onAdd: () => void;
  theme: Theme;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Add to ${name}`}
      accessibilityHint={detail}
      className="min-h-14 flex-row items-center gap-3 px-4 py-2.5 active:opacity-60"
      onPress={onAdd}
    >
      <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: glow }}>
        <AssistantLogo name={logo} size={20} color={ink} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="text-[15px] font-medium" style={{ color: theme.text }}>{name}</Text>
        {detail ? <Text className="text-[13px] leading-5" style={{ color: theme.textSecondary }}>{detail}</Text> : null}
      </View>
      <View className="rounded-full px-4 py-2" style={{ backgroundColor: "#FFBF54" }}>
        <Text className="text-[13px] font-bold" style={{ color: "#301D00" }}>Add</Text>
      </View>
    </Pressable>
  );
}

export function AddAssistants({ theme }: { theme: Theme }) {
  return (
    <>
      <AddRow name="Claude" logo="claude" ink="#D97757" glow="#D9775726" onAdd={addToClaude} theme={theme} />
      <View className="ml-16 mr-4 h-px" style={{ backgroundColor: theme.sheetBorder }} />
      <AddRow name="ChatGPT" detail="Press plus and paste" logo="chatgpt" ink={theme.text} glow="#10A37F26" onAdd={() => void addToChatGpt()} theme={theme} />
    </>
  );
}
