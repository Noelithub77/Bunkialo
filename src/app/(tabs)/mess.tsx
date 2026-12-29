import { PullRefresh } from "@/components/ui/pull-refresh";
import { useDirectionalRefresh } from "@/hooks/use-directional-refresh";
import { DayMeals } from "@/components/mess/day-meals";
import { MealCarousel } from "@/components/mess/meal-carousel";
import { MealDaySelector } from "@/components/mess/meal-day-selector";
import { Container } from "@/components/ui/container";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useMinute } from "@/hooks/use-minute";
import { useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { ScrollView } from "react-native-gesture-handler";

export default function MessScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const [refreshing, setRefreshing] = useState(false);
  const [now, refreshNow] = useMinute();
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const selectedDay = pickedDay ?? now.getDay();

  const handleRefresh = () => {
    setRefreshing(true);
    refreshNow();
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
          <PullRefresh
            enabled={refreshGesture.enabled}
            refreshing={refreshing}
            onRefresh={refreshGesture.onRefresh}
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
