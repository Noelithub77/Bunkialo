import { DishPlate } from "@/components/mess/dish-plate";
import { CardRise } from "@/components/ui/card-rise";
import { Colors } from "@/constants/theme";
import { MEAL_PHOTOS } from "@/data/meal-photos";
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
import { Pressable, Text, View } from "react-native";

const PLATE = 108;
const COUNTDOWN_MINUTES = 60;

function GlanceCard({ label, glow, onPress, children }: {
  label: string;
  glow: string | null;
  onPress: () => void;
  children: ReactNode;
}) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="h-[166px] flex-1 overflow-hidden rounded-[22px] border p-3.5 active:opacity-80"
      style={{ backgroundColor: theme.background, borderColor: theme.border }}
    >
      {glow ? <CardRise color={glow} dark={dark} /> : null}
      {children}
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
      <View className="mt-2.5 flex-row items-baseline gap-1.5">
        <Text
          className="font-bold"
          style={{ color: theme.text, fontSize: value.length > 2 ? 40 : 50, lineHeight: 56, letterSpacing: -1.8, fontVariant: ["tabular-nums"] }}
        >
          {value}
        </Text>
        <Text className="text-[13px]" style={{ color: theme.textSecondary }}>{unit}</Text>
      </View>
      <Text className="mt-auto text-[15px] font-semibold leading-[19px]" numberOfLines={2} style={{ color: theme.text }}>{name}</Text>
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
    <GlanceCard label={`${meal.name}, ${when}, ${dish}`} glow={photo ? MEAL_PHOTOS[photo].glow : MEAL_COLORS[meal.type]} onPress={onPress}>
      <Text className="text-[12.5px] font-medium" numberOfLines={1} style={{ color: theme.textSecondary }}>
        {meal.name}, {when}
      </Text>
      <Text className="mt-2 text-[19px] font-bold leading-[22px]" numberOfLines={2} style={{ color: theme.text, letterSpacing: -0.3 }}>
        {dish}
      </Text>
      {photo ? <DishPlate photo={photo} size={PLATE} style={{ position: "absolute", right: -20, bottom: -34 }} /> : null}
    </GlanceCard>
  );
}
