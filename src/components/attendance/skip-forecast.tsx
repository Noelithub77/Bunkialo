import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { haptic } from "@/utils/haptics";
import { percentAfterSkipping, REQUIRED_PERCENT, skipsLeft } from "@/utils/skip-forecast";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

const MOST = 30;

/** Where attendance lands after missing the next few classes. */
export function SkipForecast({ attended, total }: { attended: number; total: number }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [skipped, setSkipped] = useState(1);
  const percent = percentAfterSkipping(attended, total, skipped);
  const left = skipsLeft(attended, total, REQUIRED_PERCENT);
  return (
    <View className="flex-row items-center gap-3">
      <View className="flex-1">
        <Text className="text-[15px] leading-5" style={{ color: theme.textSecondary }}>
          <Text style={{ color: theme.text }}>{`Skip ${skipped} more`}</Text>
          {" and you are at "}
          <Text style={{ color: percent < REQUIRED_PERCENT ? theme.dangerInk : theme.text }}>{`${percent}%`}</Text>
        </Text>
        <Text className="mt-0.5 text-[13px]" style={{ color: theme.textSecondary }}>
          {left > 0 ? `${left} at most to stay at ${REQUIRED_PERCENT}%` : `No skips left at ${REQUIRED_PERCENT}%`}
        </Text>
      </View>
      {([["remove", "Skip one less", -1], ["add", "Skip one more", 1]] as const).map(([icon, label, by]) => {
        const disabled = by < 0 ? skipped <= 1 : skipped >= MOST;
        return (
          <Pressable
            key={icon} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} hitSlop={4}
            onPress={() => {
              haptic("selection");
              setSkipped((count) => count + by);
            }}
            className="h-9 w-9 items-center justify-center rounded-full border active:opacity-60"
            style={{ borderColor: theme.border, opacity: disabled ? 0.35 : 1 }}
          >
            <Ionicons name={icon} size={17} color={theme.text} />
          </Pressable>
        );
      })}
    </View>
  );
}
