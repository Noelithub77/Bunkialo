import { Ring } from "@/components/ui/ring";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { REQUIRED_PERCENT, SAFE_PERCENT } from "@/utils/skip-forecast";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";

const percentColor = (percent: number) =>
  percent >= SAFE_PERCENT ? Colors.status.success : percent >= REQUIRED_PERCENT ? Colors.status.warning : Colors.status.danger;

/** The closed course card: how attendance stands, the course, and the bunks left. */
export function CourseCardHeader({ name, custom, attended, total, percent, metric, editing, expanded, onPress, onMetric, onSetup }: {
  name: string;
  custom: boolean;
  attended: number;
  total: number;
  percent: number;
  /** Null until the course has its credits. */
  metric: { value: number; caption: string; color: string } | null;
  editing: boolean;
  expanded: boolean;
  onPress: () => void;
  onMetric: () => void;
  onSetup: () => void;
}) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={editing ? `Edit ${name}` : name} accessibilityState={editing ? undefined : { expanded }}
      onPress={onPress} className="flex-row items-center gap-3.5 p-4 active:opacity-80"
    >
      {custom ? (
        <View className="h-[52px] w-[52px] items-center justify-center rounded-full border" style={{ borderColor: theme.border }}>
          <Ionicons name="create-outline" size={20} color={theme.textSecondary} />
        </View>
      ) : (
        <Ring share={percent / 100} color={percentColor(percent)} track={theme.border} size={52} width={4.5}>
          <Text className="text-[13px] font-bold" style={{ color: theme.text }}>{total > 0 ? `${Math.round(percent)}%` : "0"}</Text>
        </Ring>
      )}
      <View className="flex-1 gap-0.5">
        <Text className="text-[16px] font-semibold leading-[21px]" numberOfLines={2} style={{ color: theme.text }}>{name}</Text>
        <Text className="text-[13px]" style={{ color: theme.textSecondary }}>{custom ? "Custom course" : total > 0 ? `${attended} of ${total} classes` : "No classes yet"}</Text>
      </View>
      {editing ? (
        <Ionicons name="pencil" size={18} color={theme.amberInk} />
      ) : metric ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${metric.value} bunks, ${metric.caption}`} onPress={onMetric} hitSlop={10} className="min-w-[60px] items-end active:opacity-60">
          <Text className="text-[26px] font-bold leading-[30px]" style={{ color: metric.color, letterSpacing: -0.5, fontVariant: ["tabular-nums"] }}>{metric.value}</Text>
          <Text className="text-[11px] font-medium" style={{ color: theme.textSecondary }}>{metric.caption}</Text>
        </Pressable>
      ) : (
        <Pressable accessibilityRole="button" onPress={onSetup} hitSlop={8} className="rounded-full px-3.5 py-2 active:opacity-70" style={{ backgroundColor: theme.amberSoft }}>
          <Text className="text-[13px] font-semibold" style={{ color: theme.onAmber }}>Set up</Text>
        </Pressable>
      )}
    </Pressable>
  );
}
