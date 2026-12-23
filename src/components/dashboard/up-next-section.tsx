import { LeaveLine } from "@/components/leave/leave-line";
import { getCurrentMeal } from "@/data/mess";
import { useClassDay } from "@/hooks/use-class-day";
import { useFreeGap } from "@/hooks/use-free-gap";
import { useMinute } from "@/hooks/use-minute";
import { getCurrentAndNextClass, useTimetableStore } from "@/stores/timetable-store";
import { router } from "expo-router";
import { useMemo } from "react";
import { View } from "react-native";
import { ExamCard } from "./exam-card";
import { ClassGlance, FreeGlance, MealGlance } from "./glance-cards";
import { RewindCard } from "./rewind-card";

export function UpNextSection() {
  const slots = useTimetableStore((state) => state.slots);
  const [now] = useMinute();
  const { currentClass, nextClass } = useMemo(() => getCurrentAndNextClass(slots, now), [slots, now]);
  const { current: currentMeal, next: nextMeal } = useMemo(() => getCurrentMeal(now), [now]);

  const gap = useFreeGap(slots, now, useClassDay(now));
  const openTimetable = () => router.push("/(tabs)/timetable");

  return (
    <View className="mb-4">
      <RewindCard now={now} />
      <ExamCard now={now} />
      <View className="flex-row gap-2.5">
        {gap ? (
          <FreeGlance
            until={gap.until} next={gap.next} room={gap.room}
            onPress={gap.room ? () => router.push({ pathname: "/campus-map", params: { room: gap.room } }) : openTimetable}
          />
        ) : (
          <ClassGlance slot={currentClass ?? nextClass} active={Boolean(currentClass)} now={now} onPress={openTimetable} />
        )}
        <MealGlance
          meal={currentMeal ?? nextMeal} active={Boolean(currentMeal)}
          onPress={() => router.push("/(tabs)/mess")}
        />
      </View>
      <LeaveLine now={now} />
    </View>
  );
}
