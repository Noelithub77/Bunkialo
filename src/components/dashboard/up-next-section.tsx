import { getCurrentMeal } from "@/data/mess";
import { useMinute } from "@/hooks/use-minute";
import { getCurrentAndNextClass, useTimetableStore } from "@/stores/timetable-store";
import { router } from "expo-router";
import { useMemo } from "react";
import { View } from "react-native";
import { ExamCard } from "./exam-card";
import { ClassGlance, MealGlance } from "./glance-cards";

export function UpNextSection() {
  const slots = useTimetableStore((state) => state.slots);
  const [now] = useMinute();
  const { currentClass, nextClass } = useMemo(() => getCurrentAndNextClass(slots, now), [slots, now]);
  const { current: currentMeal, next: nextMeal } = useMemo(() => getCurrentMeal(now), [now]);

  return (
    <View className="mb-4">
      <ExamCard now={now} />
      <View className="flex-row gap-2.5">
        <ClassGlance
          slot={currentClass ?? nextClass} active={Boolean(currentClass)} now={now}
          onPress={() => router.push("/(tabs)/timetable")}
        />
        <MealGlance
          meal={currentMeal ?? nextMeal} active={Boolean(currentMeal)}
          onPress={() => router.push("/(tabs)/mess")}
        />
      </View>
    </View>
  );
}
