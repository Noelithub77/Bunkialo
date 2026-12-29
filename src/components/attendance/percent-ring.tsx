import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { REQUIRED_PERCENT } from "@/utils/attendance-limits";
import Ionicons from "@expo/vector-icons/Ionicons";
import { View } from "react-native";
import { Text } from "@/components/ui/text";
import Svg, { Circle } from "react-native-svg";

const [SIZE, LINE] = [54, 3];
const RADIUS = (SIZE - LINE) / 2;
const AROUND = 2 * Math.PI * RADIUS;

/** Attendance as a thin ring in the course colour. The number is red below the required percentage. */
export function PercentRing({ percent, color }: {
  /** Null before the first class. */
  percent: number | null;
  color: string;
}) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const share = Math.min(1, Math.max(0, (percent ?? 0) / 100));
  return (
    <View className="items-center justify-center" style={{ width: SIZE, height: SIZE }}>
      <Svg width={SIZE} height={SIZE} style={{ position: "absolute" }}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={theme.text} strokeOpacity={isDark ? 0.12 : 0.08} strokeWidth={LINE} fill="none" />
        {share > 0 && (
          <Circle
            cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={color} strokeWidth={LINE} strokeLinecap="round" fill="none"
            strokeDasharray={[AROUND * share, AROUND]} transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        )}
      </Svg>
      {percent === null ? <Ionicons name="book-outline" size={18} color={theme.textSecondary} /> : (
        <Text className="text-[14px] font-semibold" style={{ color: percent < REQUIRED_PERCENT ? theme.dangerInk : theme.text, letterSpacing: -0.3, fontVariant: ["tabular-nums"] }}>
          {Math.round(percent)}
          <Text className="text-[10px] font-medium" style={{ color: theme.textSecondary }}>%</Text>
        </Text>
      )}
    </View>
  );
}
