import { useDirectionalRefresh } from "@/hooks/use-directional-refresh";
import { DayMeals } from "@/components/mess/day-meals";
import { MealCarousel } from "@/components/mess/meal-carousel";
import { MealDaySelector } from "@/components/mess/meal-day-selector";
import { Container } from "@/components/ui/container";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { RefreshControl, Text, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

export default function MessScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const selectedDay = pickedDay ?? now.getDay();

  useFocusEffect(useCallback(() => {
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      setNow(new Date());
      timer = setTimeout(tick, 60_000 - Date.now() % 60_000);
    }
    tick();
    return () => clearTimeout(timer);
  }, []));

  const handleRefresh = () => {
    setRefreshing(true);
    setNow(new Date());
    setTimeout(() => setRefreshing(false), 500);
  };

  const refreshGesture = useDirectionalRefresh(handleRefresh);

  return (
    <Container>
      <ScrollView
        {...refreshGesture.touchHandlers}
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            enabled={refreshGesture.enabled}
            refreshing={refreshing}
            onRefresh={refreshGesture.onRefresh}
            tintColor={theme.text}
          />
        }
      >
        {/* header */}
        <View className="flex-row items-center justify-between mb-4">
          <Text className="text-[28px] font-bold" style={{ color: theme.text }}>
            Mess Menu
          </Text>
        </View>

        {/* up next carousel */}
        <Text
          className="text-base font-semibold mt-6 mb-2"
          style={{ color: theme.text }}
        >
          Up next
        </Text>
        <MealCarousel now={now} />

        {/* day schedule */}
        <View className="mt-6">
          <Text
            className="text-base font-semibold"
            style={{ color: theme.text }}
          >
            {selectedDay === now.getDay() ? "Today’s menu" : "Daily menu"}
          </Text>
          <MealDaySelector
            selectedDay={selectedDay}
            today={now.getDay()}
            onSelect={(day) => setPickedDay(day === now.getDay() ? null : day)}
          />
          <DayMeals selectedDay={selectedDay} now={now} />
        </View>
      </ScrollView>
    </Container>
  );
}
