import { CardGlow } from "@/components/ui/card-glow";
import { Colors } from "@/constants/theme";
import { MEAL_COLORS, getMenuForDay } from "@/data/mess";
import { useColorScheme } from "@/hooks/use-color-scheme";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useMemo } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { MEAL_ICONS, MealItems } from "./meal-card";

interface DayMealsProps {
  now: Date;
  selectedDay: number;
}

export function DayMeals({ selectedDay, now }: DayMealsProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const dayMenu = useMemo(() => getMenuForDay(selectedDay), [selectedDay]);

  const currentDay = now.getDay();
  const currentTime = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
  const isToday = selectedDay === currentDay;

  const formatTime = (time: string) => {
    const [h, m] = time.split(":").map(Number);
    const period = h >= 12 ? "PM" : "AM";
    const hour = h % 12 || 12;
    return `${hour}:${m.toString().padStart(2, "0")} ${period}`;
  };

  if (!dayMenu) {
    return (
      <View
        className="items-center justify-center rounded-2xl px-8 py-8 gap-2"
        style={{ backgroundColor: theme.backgroundSecondary }}
      >
        <Ionicons
          name="restaurant-outline"
          size={32}
          color={theme.textSecondary}
        />
        <Text className="text-sm" style={{ color: theme.textSecondary }}>
          No menu available
        </Text>
      </View>
    );
  }

  return (
    <View className="gap-2 pt-1">
      {dayMenu.meals.map((meal, index) => {
        const mealColor = MEAL_COLORS[meal.type];
        const isNow =
          isToday &&
          currentTime >= meal.startTime &&
          currentTime < meal.endTime;
        const isPast = isToday && currentTime >= meal.endTime;
        const titleColor = isPast ? theme.textSecondary : isDark ? Colors.gray[200] : theme.text;
        const detailColor = isPast ? theme.textSecondary : isDark ? Colors.gray[300] : theme.text;

        return (
          <View
            key={meal.type}
            className="flex-row items-start min-h-[100px]"
            style={index === 0 ? { marginTop: 4 } : undefined}
          >
            {/* time column */}
            <View className="w-14 items-end pr-2 pt-0.5">
              <Text
                className="text-[10px] font-medium"
                style={{ color: detailColor }}
              >
                {formatTime(meal.startTime)}
              </Text>
              <Text className="text-[10px]" style={{ color: theme.textSecondary }}>
                -
              </Text>
              <Text className="text-[10px] font-medium" style={{ color: theme.textSecondary }}>
                {formatTime(meal.endTime)}
              </Text>
            </View>

            {/* timeline indicator */}
            <View className="w-6 items-center self-stretch">
              <View
                className="mt-1 h-2.5 w-2.5 rounded-full"
                style={[
                  {
                    backgroundColor: isNow ? Colors.status.success : mealColor,
                  },
                  isPast && { opacity: 0.4 },
                ]}
              />
              {index < dayMenu.meals.length - 1 && (
                <View
                  className="mt-1 w-0.5 flex-1"
                  style={{ backgroundColor: theme.border }}
                />
              )}
            </View>

            {/* meal card */}
            <View
              className="ml-1.5 flex-1 overflow-hidden rounded-[18px] border p-4"
              style={{
                backgroundColor: isDark ? Colors.black : mealColor + (isPast ? "30" : "20"),
                borderColor: isNow ? Colors.status.success + "99" : theme.border,
              }}
            >
              {isDark && <CardGlow color={mealColor} muted={isPast} />}
              <View className="mb-2 flex-row items-center justify-between gap-2">
                <View className="flex-row items-center gap-1">
                  <Ionicons
                    name={MEAL_ICONS[meal.type]}
                    size={18}
                    color={detailColor}
                  />
                  <Text
                    className="text-[15px] font-semibold"
                    style={{ color: titleColor }}
                  >
                    {meal.name}
                  </Text>
                </View>
                {isNow && (
                  <View className="flex-row items-center gap-1.5">
                    <View className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: Colors.status.success }} />
                    <Text className="text-xs font-semibold" style={{ color: isDark ? Colors.status.success : theme.text }}>Now</Text>
                  </View>
                )}
              </View>
              <MealItems items={meal.items} past={isPast} />
            </View>
          </View>
        );
      })}
    </View>
  );
}
