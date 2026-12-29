import { RiseCard } from "@/components/ui/card-rise";
import { Colors } from "@/constants/theme";
import { MEAL_COLORS, type Meal } from "@/data/mess";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useFavouriteDishes } from "@/hooks/use-favourite-dish";
import { clockText, minuteOf } from "@/utils/clock";
import { dishPhoto, mealHighlights } from "@/utils/dishes";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { DishGlass } from "./dish-glass";
import { FAVOURITE_COLOR, MealItems } from "./meal-card";

/** One meal of the day: its best dish over its photo, or every dish once opened. */
export function MealCarouselCard({ meal, minute, focused, expanded, onPress }: {
  meal: Meal;
  /** The minute of the day it is now, or -1 for tomorrow's meals. */
  minute: number;
  focused: boolean;
  expanded: boolean;
  onPress: () => void;
}) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const { isFavourite, canFavourite, toggle } = useFavouriteDishes();
  const opens = minuteOf(meal.startTime);
  const closes = minuteOf(meal.endTime);
  const serving = minute >= opens && minute < closes;
  const over = minute >= closes;
  const { dish, sides } = mealHighlights(meal);
  const photo = expanded ? null : dishPhoto(dish);
  const quiet = photo ? theme.text : theme.textSecondary;
  const when = serving ? `until ${clockText(closes)}` : over ? "over" : clockText(opens);
  const favourite = isFavourite(dish);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${meal.name}, ${when}, ${dish}`}
      accessibilityState={{ expanded }}
      onPress={onPress}
      style={!focused && { opacity: over ? 0.5 : 0.7, transform: [{ scale: 0.95 }] }}
    >
      <RiseCard
        color={photo ? null : MEAL_COLORS[meal.type]}
        photo={photo ? <DishGlass photo={photo} /> : null}
        outline={serving ? Colors.status.success : undefined}
        className="min-h-[174px] p-4"
      >
      <View className="flex-row items-center gap-1.5">
        {serving ? <View className="h-2 w-2 rounded-full" style={{ backgroundColor: Colors.status.success }} /> : null}
        <Text className="flex-1 text-[13px] font-medium" numberOfLines={1} style={{ color: quiet, opacity: photo ? 0.8 : 1 }}>
          {meal.name}, {when}
        </Text>
        {canFavourite(dish) ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${dish}, favourite`}
            accessibilityState={{ selected: favourite }}
            hitSlop={12}
            onPress={() => toggle(dish)}
          >
            <Ionicons name={favourite ? "heart" : "heart-outline"} size={20} color={favourite ? FAVOURITE_COLOR : quiet} />
          </Pressable>
        ) : null}
      </View>
      <Text className="mt-2 text-[21px] font-bold leading-[25px]" numberOfLines={2} style={{ color: theme.text, letterSpacing: -0.3 }}>
        {dish}
      </Text>
      {expanded ? (
        <View className="mt-3"><MealItems items={meal.items} past={over} /></View>
      ) : (
        <View className="mt-1.5 w-[56%] gap-0.5">
          {sides.map((side) => (
            <Text key={side} className="text-[13px]" numberOfLines={1} style={{ color: quiet, opacity: photo ? 0.8 : 1 }}>{side}</Text>
          ))}
        </View>
      )}
      </RiseCard>
    </Pressable>
  );
}
