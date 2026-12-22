import { Ring } from "@/components/ui/ring";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { haptic } from "@/utils/haptics";
import { percentAfterSkipping, REQUIRED_PERCENT, skipsLeft } from "@/utils/skip-forecast";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

const MOST = 30;
const SAFE_PERCENT = 80;

function Step({ icon, label, disabled, onPress }: { icon: "add" | "remove"; label: string; disabled: boolean; onPress: () => void }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={6}
      onPress={() => {
        haptic("selection");
        onPress();
      }}
      className="h-9 w-9 items-center justify-center rounded-full border active:opacity-60"
      style={{ borderColor: theme.border, opacity: disabled ? 0.35 : 1 }}
    >
      <Ionicons name={icon} size={18} color={theme.text} />
    </Pressable>
  );
}

/** Where attendance lands after missing the next few classes. */
export function SkipForecast({ attended, total }: { attended: number; total: number }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [skipped, setSkipped] = useState(1);
  const percent = percentAfterSkipping(attended, total, skipped);
  const left = skipsLeft(attended, total, REQUIRED_PERCENT);
  const color = percent >= SAFE_PERCENT ? Colors.status.success : percent >= REQUIRED_PERCENT ? Colors.status.warning : Colors.status.danger;
  return (
    <View className="mb-4 flex-row items-center gap-4">
      <Ring share={percent / 100} color={color} track={theme.border} size={64} width={6}>
        <Text className="text-[16px] font-bold" style={{ color: theme.text }}>{percent}%</Text>
      </Ring>
      <View className="flex-1">
        <Text className="text-[15px] font-semibold" style={{ color: theme.text }}>If you skip {skipped}</Text>
        <Text className="mt-0.5 text-[12.5px]" style={{ color: theme.textSecondary }}>
          {left > 0 ? `${left} at most to stay at ${REQUIRED_PERCENT}%` : `No skips left at ${REQUIRED_PERCENT}%`}
        </Text>
      </View>
      <View className="flex-row gap-2">
        <Step icon="remove" label="Skip one less" disabled={skipped <= 1} onPress={() => setSkipped((count) => count - 1)} />
        <Step icon="add" label="Skip one more" disabled={skipped >= MOST} onPress={() => setSkipped((count) => count + 1)} />
      </View>
    </View>
  );
}
