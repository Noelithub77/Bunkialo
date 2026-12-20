import { Colors } from "@/constants/theme";
import type { MealType } from "@/data/mess";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { Text, View } from "react-native";

export const MEAL_ICONS: Record<MealType, keyof typeof Ionicons.glyphMap> = {
  breakfast: "sunny-outline",
  lunch: "restaurant-outline",
  snacks: "cafe-outline",
  dinner: "moon-outline",
};

export function MealGlow({ color, past }: { color: string; past: boolean }) {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[color + (past ? "24" : "42"), color + (past ? "0A" : "12"), color + "00"]}
      locations={[0, 0.42, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0.72, y: 0.48 }}
      style={{ position: "absolute", inset: 0 }}
    />
  );
}

export function MealItems({ items, past }: { items: string[]; past: boolean }) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  return (
    <View className="flex-row flex-wrap gap-1.5">
      {items.map((item, index) => (
        <View
          key={index}
          className="max-w-full rounded-full border px-2 py-[3px]"
          style={{
            backgroundColor: dark ? Colors.black + "99" : theme.background,
            borderColor: dark ? Colors.white + "24" : theme.border,
          }}
        >
          <Text className="text-[11px]" style={{ color: past ? theme.textSecondary : theme.text }}>
            {item}
          </Text>
        </View>
      ))}
    </View>
  );
}
