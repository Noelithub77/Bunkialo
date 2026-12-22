import { CardRise } from "@/components/ui/card-rise";
import { Colors } from "@/constants/theme";
import { MEAL_PHOTOS } from "@/data/meal-photos";
import { MEAL_COLORS, type Meal } from "@/data/mess";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useFavouriteDishes } from "@/hooks/use-favourite-dish";
import { clockText, minuteOf } from "@/utils/clock";
import { dishPhoto, mealHighlights } from "@/utils/dishes";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";
import { DishPlate } from "./dish-plate";
import { FAVOURITE_COLOR, MealItems } from "./meal-card";

const PLATE = 118;

/** One meal of the day: its best dish and plate, or every dish once opened. */
export function MealCarouselCard({ meal, minute, focused, expanded, onPress }: {
  meal: Meal;
  /** The minute of the day it is now. */
  minute: number;
  focused: boolean;
  expanded: boolean;
  onPress: () => void;
}) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const { isFavourite, canFavourite, toggle } = useFavouriteDishes();
  const opens = minuteOf(meal.startTime);
  const closes = minuteOf(meal.endTime);
  const serving = minute >= opens && minute < closes;
  const over = minute >= closes;
  const { dish, sides } = mealHighlights(meal);
  const photo = dishPhoto(dish);
  const when = serving ? `until ${clockText(closes)}` : over ? "over" : clockText(opens);
  const favourite = isFavourite(dish);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${meal.name}, ${when}, ${dish}`}
      accessibilityState={{ expanded }}
      onPress={onPress}
      className="min-h-[176px] overflow-hidden rounded-[22px] border p-4"
      style={[
        { backgroundColor: theme.background, borderColor: serving ? Colors.status.success + "99" : theme.border },
        !focused && { opacity: over ? 0.5 : 0.7, transform: [{ scale: 0.95 }] },
      ]}
    >
      <CardRise color={photo ? MEAL_PHOTOS[photo].glow : MEAL_COLORS[meal.type]} dark={dark} />
      <View className="flex-row items-center gap-1.5">
        {serving ? <View className="h-2 w-2 rounded-full" style={{ backgroundColor: Colors.status.success }} /> : null}
        <Text className="flex-1 text-[13px] font-medium" numberOfLines={1} style={{ color: theme.textSecondary }}>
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
            <Ionicons name={favourite ? "heart" : "heart-outline"} size={20} color={favourite ? FAVOURITE_COLOR : theme.textSecondary} />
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
            <Text key={side} className="text-[13px]" numberOfLines={1} style={{ color: theme.textSecondary }}>{side}</Text>
          ))}
        </View>
      )}
      {photo && !expanded ? <DishPlate photo={photo} size={PLATE} style={{ position: "absolute", right: -18, bottom: -30 }} /> : null}
    </Pressable>
  );
}
