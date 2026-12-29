import { DishGlass } from "@/components/mess/dish-glass";
import { RiseCard } from "@/components/ui/card-rise";
import { Colors } from "@/constants/theme";
import { MEAL_COLORS, type Meal } from "@/data/mess";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useBunkStore } from "@/stores/bunk-store";
import { getDayName } from "@/stores/timetable-store";
import type { TimetableSlot } from "@/types";
import { clockParts, clockText, minuteOf, nowMinute } from "@/utils/clock";
import { timetableColor } from "@/utils/course-color";
import { dishPhoto, mealHighlights } from "@/utils/dishes";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

const COUNTDOWN_MINUTES = 60;

function GlanceCard({ label, glow, photo, onPress, children }: {
  label: string;
  glow: string | null;
  photo?: ReactNode;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} className="min-h-[132px] flex-1 active:opacity-80">
      <RiseCard color={glow} photo={photo} className="p-3.5">{children}</RiseCard>
    </Pressable>
  );
}

function Empty({ icon, text }: { icon: "calendar-outline" | "restaurant-outline"; text: string }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <View className="flex-1 items-center justify-center gap-2">
      <Ionicons name={icon} size={24} color={theme.textSecondary} />
      <Text className="text-sm" style={{ color: theme.textSecondary }}>{text}</Text>
    </View>
  );
}

/** Minutes left in class, minutes to the next one, or its time when that is further off. */
function headline(slot: TimetableSlot, active: boolean, now: Date): [value: string, unit: string] {
  const minute = nowMinute(now);
  if (active) return [String(minuteOf(slot.endTime) - minute), "min left"];
  const wait = slot.dayOfWeek === now.getDay() ? minuteOf(slot.startTime) - minute : -1;
  return wait > 0 && wait <= COUNTDOWN_MINUTES ? [String(wait), "min to go"] : clockParts(minuteOf(slot.startTime));
}

export function ClassGlance({ slot, active, now, onPress }: {
  slot: TimetableSlot | null;
  active: boolean;
  now: Date;
  onPress: () => void;
}) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const configured = useBunkStore((state) => state.courses.find(({ courseId }) => courseId === slot?.courseId)?.config);
  if (!slot) {
    return <GlanceCard label="No classes, open timetable" glow={null} onPress={onPress}><Empty icon="calendar-outline" text="No classes" /></GlanceCard>;
  }
  const color = timetableColor(slot.courseId, configured?.color);
  const name = configured?.alias || slot.courseName;
  const [value, unit] = headline(slot, active, now);
  const room = slot.room?.replace("-", " ");
  const today = slot.dayOfWeek === now.getDay();
  return (
    <GlanceCard label={`${name}, ${value} ${unit}${room ? `, ${room}` : ""}`} glow={color} onPress={onPress}>
      <View className="flex-row items-center gap-1.5">
        <Ionicons name="school" size={14} color={color} />
        <Text className="flex-1 text-[12.5px] font-medium" numberOfLines={1} style={{ color: theme.textSecondary }}>
          {room ?? (active ? "Now" : "Next class")}
        </Text>
        {today ? null : (
          <Text className="text-[12.5px] font-medium" style={{ color: theme.textSecondary }}>{getDayName(slot.dayOfWeek)}</Text>
        )}
      </View>
      <Text className="mt-1.5 text-[19px] font-bold leading-[22px]" numberOfLines={3} style={{ color: theme.text, letterSpacing: -0.3 }}>
        {name}
      </Text>
      <View className="mt-auto flex-row items-baseline gap-1 pt-2">
        <Text className="text-[22px] font-semibold leading-[26px]" style={{ color: theme.text, letterSpacing: -0.4, fontVariant: ["tabular-nums"] }}>
          {value}
        </Text>
        <Text className="text-[13px] opacity-80" style={{ color: theme.text }}>{unit}</Text>
      </View>
    </GlanceCard>
  );
}

/** A free hour between classes, and an empty classroom to spend it in. */
export function FreeGlance({ until, next, room, onPress }: {
  until: number;
  next: TimetableSlot;
  room: string | null;
  onPress: () => void;
}) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const alias = useBunkStore((state) => state.courses.find(({ courseId }) => courseId === next.courseId)?.config?.alias);
  const name = alias || next.courseName;
  const time = `Free till ${clockText(until)}`;
  return (
    <GlanceCard label={`${time}, then ${name}${room ? `. ${room} is empty` : ""}`} glow={Colors.status.success} onPress={onPress}>
      <Text className="text-[19px] font-bold leading-[22px]" style={{ color: theme.text, letterSpacing: -0.3 }}>{time}</Text>
      <Text className="mt-1.5 text-[12.5px] font-medium" numberOfLines={2} style={{ color: theme.textSecondary }}>Then {name}</Text>
      {room ? (
        <View className="mt-auto flex-row items-center gap-1.5 pt-2">
          <Ionicons name="walk" size={16} color={theme.text} />
          <Text className="flex-1 text-[14px] font-semibold" numberOfLines={1} style={{ color: theme.text }}>{room} is empty</Text>
        </View>
      ) : null}
    </GlanceCard>
  );
}

export function MealGlance({ meal, active, onPress }: { meal: Meal | null; active: boolean; onPress: () => void }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  if (!meal) {
    return <GlanceCard label="No menu, open mess" glow={null} onPress={onPress}><Empty icon="restaurant-outline" text="No menu" /></GlanceCard>;
  }
  const { dish } = mealHighlights(meal);
  const photo = dishPhoto(dish);
  const when = active ? `until ${clockText(minuteOf(meal.endTime))}` : clockText(minuteOf(meal.startTime));
  return (
    <GlanceCard label={`${meal.name}, ${when}, ${dish}`} glow={photo ? null : MEAL_COLORS[meal.type]} photo={photo ? <DishGlass photo={photo} /> : null} onPress={onPress}>
      <Text className="text-[12.5px] font-medium" numberOfLines={1} style={{ color: photo ? theme.text : theme.textSecondary, opacity: photo ? 0.8 : 1 }}>
        {meal.name}, {when}
      </Text>
      <Text className="mt-1.5 text-[19px] font-bold leading-[22px]" numberOfLines={2} style={{ color: theme.text, letterSpacing: -0.3 }}>
        {dish}
      </Text>
    </GlanceCard>
  );
}
