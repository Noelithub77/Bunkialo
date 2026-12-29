import { Colors } from "@/constants/theme";
import type { MealType } from "@/data/mess";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useFavouriteDishes } from "@/hooks/use-favourite-dish";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

export const FAVOURITE_COLOR = "#FF7A8A";

export const MEAL_ICONS: Record<MealType, keyof typeof Ionicons.glyphMap> = {
  breakfast: "sunny-outline",
  lunch: "restaurant-outline",
  snacks: "cafe-outline",
  dinner: "moon-outline",
};

/** Every dish of a meal. Tapping one keeps it as a favourite. */
export function MealItems({ items, past }: { items: string[]; past: boolean }) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const { isFavourite, canFavourite, toggle } = useFavouriteDishes();
  const itemColor = past ? theme.textSecondary : dark ? "#BCBCBC" : theme.text;
  return (
    <View className="flex-row flex-wrap gap-1.5">
      {items.map((item, index) => {
        const favourite = isFavourite(item);
        return (
          <Pressable
            key={index}
            disabled={!canFavourite(item)}
            accessibilityRole={canFavourite(item) ? "button" : undefined}
            accessibilityLabel={canFavourite(item) ? `${item}, favourite` : item}
            accessibilityState={canFavourite(item) ? { selected: favourite } : undefined}
            hitSlop={4}
            onPress={() => toggle(item)}
            className="max-w-full flex-row items-center gap-1 rounded-full border px-2 py-[3px] active:opacity-60"
            style={{
              backgroundColor: dark ? Colors.black + "99" : theme.background,
              borderColor: favourite ? FAVOURITE_COLOR + "80" : dark ? Colors.white + "17" : theme.border,
            }}
          >
            {favourite ? <Ionicons name="heart" size={10} color={FAVOURITE_COLOR} /> : null}
            <Text className="shrink text-[11px]" style={{ color: itemColor }}>{item}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
