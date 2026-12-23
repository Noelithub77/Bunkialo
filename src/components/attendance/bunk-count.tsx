import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useAttendanceUIStore } from "@/stores/attendance-ui-store";
import { haptic } from "@/utils/haptics";
import { Pressable, Text } from "react-native";

/** Bunks left, with what they are counted against. A tap switches every course between the semester and 80%. */
export function BunkCount({ value, caption }: { value: number; caption: string }) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const toggle = useAttendanceUIStore((state) => state.toggleBunkBasis);
  const tone = value > 3 ? (isDark ? "#9BE3B6" : "#15803D") : value >= 0 ? theme.amberInk : theme.dangerInk;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${Math.abs(value)} ${caption}`} accessibilityHint="Switches between this semester and 80%"
      onPress={() => {
        haptic("selection");
        toggle();
      }}
      hitSlop={{ top: 14, bottom: 14, left: 8, right: 16 }} className="min-w-[76px] items-end active:opacity-60"
    >
      <Text className="text-[27px] leading-[30px]" style={{ color: tone, letterSpacing: -0.8, fontVariant: ["tabular-nums"] }}>
        {Math.abs(value)}
      </Text>
      <Text className="text-[12px]" style={{ color: theme.textSecondary }}>{caption}</Text>
    </Pressable>
  );
}
