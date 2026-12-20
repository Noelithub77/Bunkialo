import { MealItems } from "@/components/mess/meal-card";
import { CardGlow } from "@/components/ui/card-glow";
import { Colors } from "@/constants/theme";
import type { Meal } from "@/data/mess";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { formatTimeDisplay } from "@/stores/timetable-store";
import type { TimetableSlot } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";

type QuickGlanceCardProps = {
  isActive: boolean;
  onPress: () => void;
} & (
  | { type: "class"; data: TimetableSlot | null }
  | { type: "meal"; data: Meal | null }
);

export function QuickGlanceCard({ type, data, isActive, onPress }: QuickGlanceCardProps) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const accent = isDark ? Colors.yellow : theme.amberInk;
  const label = type === "class" ? "Class" : "Meal";
  const title = data
    ? type === "class" ? data.courseName : data.name
    : type === "class" ? "No classes scheduled" : "No meals scheduled";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={type === "class" ? "Open timetable" : "Open mess menu"}
      className="flex-1 overflow-hidden rounded-[20px] border active:opacity-75"
      style={{ backgroundColor: theme.background, borderColor: theme.border }}
      onPress={onPress}
    >
      {isDark && data && <CardGlow color={Colors.yellow} muted={!isActive} />}
      <View className="flex-1 gap-2 p-3.5">
        <View className="flex-row items-center gap-2">
          <Ionicons
            name={type === "class" ? "time-outline" : "restaurant-outline"}
            size={17}
            color={accent}
          />
          <Text className="flex-1 text-xs font-semibold" style={{ color: accent }}>
            {data ? isActive ? "Now" : "Up next" : label}
          </Text>
          <Ionicons name="chevron-forward" size={13} color={theme.textSecondary} />
        </View>
        <Text className="text-base font-semibold leading-[21px]" style={{ color: isDark ? Colors.gray[200] : theme.text }}>
          {title}
        </Text>
        {data && (type === "class" ? (
          <View className="flex-row flex-wrap items-center gap-x-1">
            <Text className="text-xs leading-[18px]" style={{ color: theme.textSecondary }}>
              {formatTimeDisplay(data.startTime)}
            </Text>
            <Text className="text-xs leading-[18px]" style={{ color: theme.textSecondary }}>
              – {formatTimeDisplay(data.endTime)}
            </Text>
          </View>
        ) : (
          <MealItems items={data.items.slice(0, 2)} past={false} />
        ))}
      </View>
    </Pressable>
  );
}
