import { PillButton } from "@/components/ui/pill-button";
import { PopupSheet, SheetIconButton } from "@/components/ui/popup-sheet";
import { Text } from "@/components/ui/text";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { ScrollView, View } from "react-native";
import { addToChatGpt, AssistantLogo } from "./assistant-links";

/** What to do, and in `press` the label as ChatGPT writes it. */
const STEPS: { say: string; press: string }[][] = [
  [{ press: "+", say: "Press" }, { press: "Add custom MCP server", say: "then" }],
  [{ press: "Server URL", say: "Name it Bunkialo and paste into" }],
  [{ press: "OAuth", say: "Choose" }],
  [{ press: "I understand and want to continue", say: "Tick" }, { press: "Create as a plugin", say: "then press" }],
  [{ press: "Allow", say: "Bunkialo opens. Press" }],
];

/** Stays open while ChatGPT is in the browser, so the student can come back to it. */
export function ChatGptSteps({ onClose }: { onClose: () => void }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <PopupSheet onClose={onClose}>
      <View className="mb-5 flex-row items-center gap-3">
        <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: "#10A37F26" }}>
          <AssistantLogo name="chatgpt" size={24} color={theme.text} />
        </View>
        <View className="flex-1">
          <Text accessibilityRole="header" className="text-xl font-bold" style={{ color: theme.text }}>Add to ChatGPT</Text>
          <Text className="text-[13px] leading-5" style={{ color: theme.textSecondary }}>Needs ChatGPT Plus</Text>
        </View>
        <SheetIconButton icon="close" label="Close" onPress={onClose} />
      </View>
      <ScrollView className="shrink" contentContainerClassName="gap-4 pb-6">
        {STEPS.map((parts, index) => (
          <View
            key={parts[0].say}
            accessible
            accessibilityLabel={`Step ${index + 1}. ${parts.map(({ press, say }) => `${say} ${press}`).join(" ")}`}
            className="flex-row gap-3"
          >
            <View className="h-7 w-7 items-center justify-center rounded-full border" style={{ borderColor: `${theme.amberInk}66` }}>
              <Text className="text-[13px] font-bold" style={{ color: theme.amberInk }}>{index + 1}</Text>
            </View>
            <View className="flex-1 flex-row flex-wrap items-center gap-x-1.5 gap-y-1.5">
              {parts.map(({ press, say }) => (
                <View key={say} className="max-w-full flex-row flex-wrap items-center gap-x-1.5 gap-y-1.5">
                  <Text className="text-[15px] leading-7" style={{ color: theme.text }}>{say}</Text>
                  <View className="rounded-lg border px-2 py-0.5" style={{ backgroundColor: theme.background, borderColor: theme.sheetBorder }}>
                    <Text className="text-[13px] font-semibold leading-5" style={{ color: theme.text }}>{press}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
      <PillButton variant="accent" label="Copy and open ChatGPT" onPress={() => void addToChatGpt()} />
    </PopupSheet>
  );
}
