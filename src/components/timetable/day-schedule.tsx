import { CardGlow } from "@/components/ui/card-glow";
import { PendingClass } from "./pending-class";
import type { ResolvedTimetable } from "@/utils/published-timetable";
import { dayPeriods } from "@/utils/timetable-day";
import { ClassDetails, LabBadge } from "./class-details";
import { timetableColor } from "@/utils/course-color";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useBunkStore } from "@/stores/bunk-store";
import { formatTimeDisplay } from "@/stores/timetable-store";
import type { DayOfWeek, TimetableSlot } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { useMemo } from "react";
import { Text, View } from "react-native";

interface DayScheduleProps {
  now: Date;
  slots: TimetableSlot[];
  timetable: ResolvedTimetable;
  selectedDay: DayOfWeek;
}

const formatBreakDuration = (gapMinutes: number): string => {
  if (gapMinutes < 60) {
    return `${gapMinutes}m`;
  }

  const hours = Math.floor(gapMinutes / 60);
  const minutes = gapMinutes % 60;
  if (minutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${minutes}m`;
};

export function DaySchedule({
  now,
  slots,
  timetable,
  selectedDay,
}: DayScheduleProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const bunkCourses = useBunkStore((state) => state.courses);

  const getCourseColor = (courseId: string): string => {
    const course = bunkCourses.find((c) => c.courseId === courseId);
    return timetableColor(courseId, course?.config?.color);
  };

  const getSlotGradient = (
    courseColor: string,
    isPast: boolean,
    isNow: boolean,
  ) => {
    if (isNow) return [Colors.status.success + "22", Colors.status.success + "10", "#FFFFFF"] as const;
    return isPast
      ? ([courseColor + "12", "#FAFAFA", "#FFFFFF"] as const)
      : ([courseColor + "28", courseColor + "12", "#FFFFFF"] as const);
  };

  const daySlots = useMemo(
    () => dayPeriods(slots, timetable, selectedDay),
    [slots, selectedDay, timetable],
  );
  const lunchAccent = isDark ? "#65DAB0" : "#087552";

  const currentDay = now.getDay();
  const currentTime = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
  const isToday = selectedDay === currentDay;

  if (daySlots.length === 0) {
    return (
      <View
        className="items-center justify-center rounded-[16px] px-8 py-8 gap-2"
        style={{ backgroundColor: theme.background }}
      >
        <Ionicons name="cafe-outline" size={32} color={theme.textSecondary} />
        <Text className="text-sm" style={{ color: theme.textSecondary }}>
          No classes scheduled
        </Text>
      </View>
    );
  }

  return (
    <View className="pt-3">
      {daySlots.map(({ slot, gapMinutes }, index) => {
        if ("divider" in slot) {
          const lunch = slot.divider === "lunch";
          const color = lunch ? lunchAccent : theme.textSecondary;
          const line = lunch ? lunchAccent + "66" : theme.border;
          return (
            <View key={slot.id} className="mt-2 flex-row items-center">
              <View className="w-[76px] items-end pr-3">
                <Text className="text-right text-[10px] font-medium" style={{ color }}>
                  {lunch ? "Lunch break" : "Break"}
                </Text>
              </View>
              <View className="flex-1 flex-row items-center">
                <View className="h-px flex-1" style={{ backgroundColor: line }} />
                <View
                  className="mx-2 shrink flex-row items-center gap-1 rounded-full border px-2 py-0.5"
                  style={{ backgroundColor: lunch ? lunchAccent + "10" : theme.background, borderColor: line }}
                >
                  {lunch && <Ionicons name="restaurant-outline" size={13} color={color} />}
                  <Text className="shrink text-center text-[11px] font-medium" style={{ color }}>
                    {lunch
                      ? `${formatTimeDisplay(slot.startTime)} – ${formatTimeDisplay(slot.endTime)}`
                      : formatBreakDuration(gapMinutes)}
                  </Text>
                </View>
                <View className="h-px flex-1" style={{ backgroundColor: line }} />
              </View>
            </View>
          );
        }

        const courseColor = "group" in slot ? Colors.accent : getCourseColor(slot.courseId);
        const isNow =
          isToday &&
          currentTime >= slot.startTime &&
          currentTime < slot.endTime;
        const isPast = isToday && currentTime >= slot.endTime;
        const rowTopSpacing = index === 0 ? 0 : gapMinutes > 5 && gapMinutes < 30 ? 12 : 8;
        return (
          <View key={slot.id}>
            <View
              className="flex-row items-start"
              style={{ marginTop: rowTopSpacing }}
            >
              {/* time column */}
              <View className="w-[76px] items-end pr-3 pt-3.5">
                <Text
                  className="text-[13px] font-semibold"
                  style={{ color: isPast ? theme.textSecondary : theme.text }}
                >
                  {formatTimeDisplay(slot.startTime)}
                </Text>
                <Text
                  className="text-[11px]"
                  style={{ color: theme.textSecondary }}
                >
                  {formatTimeDisplay(slot.endTime)}
                </Text>
              </View>

              {"group" in slot ? (
                <PendingClass period={slot} />
              ) : (
                <View
                  className="ml-0.5 flex-1 overflow-hidden rounded-[16px]"
                  style={[
                    {
                      backgroundColor: theme.background,
                      borderLeftColor: isNow
                        ? Colors.status.success
                        : courseColor,
                      borderLeftWidth: 3,
                    },
                    isNow && {
                      borderWidth: 1,
                      borderColor: isDark
                        ? Colors.status.success + "B8"
                        : Colors.status.success + "85",
                    },
                    !isNow && { borderWidth: 1, borderColor: theme.border },
                  ]}
                >
                  {isDark ? (
                    <CardGlow color={courseColor} muted={isPast} />
                  ) : (
                    <LinearGradient
                      colors={getSlotGradient(courseColor, isPast, isNow)}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{ position: "absolute", inset: 0 }}
                    />
                  )}
                  <View className="min-h-[76px] justify-center px-3.5 py-[13px]">
                    <View className="flex-row items-start gap-2">
                      <Text
                        className="flex-1 text-[16px] font-semibold leading-[21px]"
                        style={{
                          color: isPast ? theme.textSecondary : theme.text,
                        }}
                      >
                        {slot.courseName}
                      </Text>
                      {isNow && (
                        <View
                          className="rounded-lg px-1.5 py-0.5"
                          style={{ backgroundColor: Colors.status.success }}
                        >
                          <Text className="text-[9px] font-bold text-white">
                            Now
                          </Text>
                        </View>
                      )}
                      {slot.sessionType === "lab" && <LabBadge />}
                    </View>
                    <ClassDetails slot={slot} />
                  </View>
                </View>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}
