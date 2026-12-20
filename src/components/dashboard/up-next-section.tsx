import { getCurrentMeal } from "@/data/mess";
import {
    getCurrentAndNextClass,
    useTimetableStore,
} from "@/stores/timetable-store";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";

import { QuickGlanceCard } from "./quick-glance-card";

export function UpNextSection() {
  const slots = useTimetableStore((state) => state.slots);
  const [currentTime, setCurrentTime] = useState(() => new Date());

  // Tick on minute boundaries only while Dashboard is focused.
  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setTimeout>;
      const tick = () => {
        setCurrentTime(new Date());
        timer = setTimeout(tick, 60_000 - (Date.now() % 60_000));
      };
      tick();
      return () => clearTimeout(timer);
    }, []),
  );

  // Calculate next class and meal
  const { currentClass, nextClass } = useMemo(
    () => getCurrentAndNextClass(slots, currentTime),
    [slots, currentTime],
  );
  const { current: currentMeal, next: nextMeal } = useMemo(
    () => getCurrentMeal(currentTime),
    [currentTime],
  );

  const classToShow = currentClass ?? nextClass;
  const mealToShow = currentMeal ?? nextMeal;

  const handleClassPress = () => {
    router.push("/(tabs)/timetable");
  };

  const handleMealPress = () => {
    router.push("/(tabs)/mess");
  };

  return (
    <View className="mb-4 flex-row">
      <QuickGlanceCard
        type="class"
        data={classToShow}
        isActive={Boolean(currentClass)}
        onPress={handleClassPress}
      />
      <QuickGlanceCard
        type="meal"
        data={mealToShow}
        isActive={Boolean(currentMeal)}
        onPress={handleMealPress}
      />
    </View>
  );
}
