import { addToClaude, AssistantLogo } from "@/components/assistant/assistant-links";
import { ChatGptSteps } from "@/components/assistant/chatgpt-steps";
import { CloudNote } from "@/components/assistant/cloud-note";
import { Text } from "@/components/ui/text";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { Image } from "expo-image";
import { useId, useState, type ComponentProps } from "react";
import { Pressable, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

type LogoName = ComponentProps<typeof AssistantLogo>["name"];

/** Bunkialo joined to Claude and ChatGPT. */
export function AssistantsBanner() {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const glowId = `glow-${useId().replace(/:/g, "")}`;
  const side = (name: LogoName, color: string) => (
    <View className="h-[76px] w-[76px] items-center justify-center rounded-full border" style={{ backgroundColor: theme.sheet, borderColor: theme.sheetBorder }}>
      <AssistantLogo name={name} size={38} color={color} />
    </View>
  );
  return (
    <View className="h-[220px] w-full flex-row items-center justify-center gap-4 pt-4" accessible accessibilityLabel="Bunkialo, Claude and ChatGPT">
      <Svg style={{ position: "absolute", inset: 0 }} width="100%" height="100%">
        <Defs>
          <RadialGradient id={glowId} cx="50%" cy="50%" rx="70%" ry="60%">
            <Stop offset="0" stopColor={Colors.accent} stopOpacity={isDark ? 0.2 : 0.45} />
            <Stop offset="1" stopColor={Colors.accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${glowId})`} />
      </Svg>
      {/* One line behind all three. A row centres what is laid over it too. */}
      <View className="absolute h-0.5 w-44 self-center" style={{ top: 117, backgroundColor: Colors.accent }} />
      {side("claude", "#D97757")}
      <Image source={require("../../../../assets/images/icon.png")} style={{ width: 92, height: 92, borderRadius: 46 }} />
      {side("chatgpt", theme.text)}
    </View>
  );
}

/** One button for each assistant, instead of the usual single one. */
export function AssistantsButtons({ onPress }: { onPress: () => void }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [showsSteps, setShowsSteps] = useState(false);
  const button = (name: LogoName, label: string, add: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Add to ${label}`}
      className="h-[52px] flex-1 flex-row items-center justify-center gap-2 rounded-full active:opacity-80"
      style={{ backgroundColor: Colors.accent }}
      onPress={add}
    >
      <AssistantLogo name={name} size={18} color={theme.onAmber} />
      <Text className="text-[15px] font-bold" style={{ color: theme.onAmber }}>{label}</Text>
    </Pressable>
  );
  return (
    <View>
      <View className="flex-row gap-2.5">
        {button("claude", "Claude", () => {
          addToClaude();
          onPress();
        })}
        {button("chatgpt", "ChatGPT", () => setShowsSteps(true))}
      </View>
      <View className="-mb-1 mt-2">
        <CloudNote />
      </View>
      {/* The popup stays underneath, because closing it would take the steps with it. */}
      {showsSteps ? <ChatGptSteps onClose={onPress} /> : null}
    </View>
  );
}
