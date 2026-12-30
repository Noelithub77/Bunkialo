import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps, ReactNode } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

export const MARK_SIZE = 38;
/** In dark mode a quiet fill holds the icon, words and button together in place of an outline. */
const PILL = "#141414";
type IconName = ComponentProps<typeof Ionicons>["name"];

/** A soft round icon in the colour of what is going on. */
export const StatusMark = ({ icon, color }: { icon: IconName; color: string }) => (
  <View className="items-center justify-center rounded-full" style={{ width: MARK_SIZE, height: MARK_SIZE, backgroundColor: `${color}24` }}>
    <Ionicons name={icon} size={18} color={color} />
  </View>
);

export interface StatusAction {
  label: string;
  /** What a screen reader says, when the label is too short on its own. */
  hint?: string;
  icon?: IconName;
  /** Softer than the accent, for something the student rarely needs. */
  quiet?: boolean;
  onPress: () => void;
}

/** One line on the dashboard: what is going on, and the one thing to do about it. */
export function StatusLine({ mark, title, detail, opens, busy = false, action, onPress }: {
  mark: ReactNode;
  title: string;
  detail: string;
  /** The page a tap opens. */
  opens: string;
  busy?: boolean;
  action?: StatusAction | null;
  onPress: () => void;
}) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const button = busy ? null : action;
  const ink = button?.quiet ? theme.text : Colors.dark.onAmber;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${title}, ${detail}`} accessibilityHint={`Opens ${opens}`} onPress={onPress}
      className="flex-row items-center gap-3 rounded-[28px] border py-2 active:opacity-80"
      style={{ borderColor: dark ? PILL : theme.border, backgroundColor: dark ? PILL : theme.background, paddingLeft: 10, paddingRight: button ? 8 : 16 }}
    >
      {mark}
      <View className="flex-1">
        <Text className="text-[15px] font-semibold" numberOfLines={1} style={{ color: theme.text }}>{title}</Text>
        <Text className="text-[12.5px]" numberOfLines={2} style={{ color: theme.textSecondary }}>{detail}</Text>
      </View>
      {busy ? <ActivityIndicator size="small" color={theme.textSecondary} /> : button ? (
        <Pressable
          accessibilityRole="button" accessibilityLabel={button.hint ?? button.label} onPress={button.onPress} hitSlop={{ top: 8, bottom: 8, right: 8 }}
          className="h-10 flex-row items-center gap-2 rounded-full border px-4 active:opacity-80"
          style={button.quiet ? (dark ? { borderColor: "transparent", backgroundColor: "#FFFFFF1C" } : { borderColor: theme.border }) : { borderColor: Colors.accent, backgroundColor: Colors.accent }}
        >
          {button.icon && <Ionicons name={button.icon} size={16} color={ink} />}
          <Text className="text-[14px] font-bold" style={{ color: ink }}>{button.label}</Text>
        </Pressable>
      ) : <Ionicons name="chevron-forward" size={17} color={theme.textSecondary} />}
    </Pressable>
  );
}
