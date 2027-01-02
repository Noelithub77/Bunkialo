import { RiseCard } from "@/components/ui/card-rise";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useStudentCalendar } from "@/stores/student-calendar";
import { useAcademicCalendarStore } from "@/stores/academic-calendar-store";
import { mergeCalendarReminders } from "@/utils/calendar-reminders";
import { localDate } from "@/utils/clock";
import { examCountdown } from "@/utils/exam-countdown";
import { router } from "expo-router";
import { useMemo } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

const EXAM_COLOR = "#FF7A6B";

/** Counts down to the mid and end sems. It shows by itself for the two weeks before them. */
export function ExamCard({ now }: { now: Date }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const overrides = useAcademicCalendarStore((state) => state.overrides);
  const { events } = useStudentCalendar();
  const today = localDate(now);
  const exam = useMemo(() => examCountdown(mergeCalendarReminders(events, overrides), today), [events, overrides, today]);
  if (!exam) return null;
  const { title, days, started } = exam;
  const unit = `${days === 1 ? "day" : "days"}${started ? " left" : ""}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={days ? `${title}, ${days} ${unit}` : `${title} today`}
      onPress={() => router.push("/acad-cal")}
      className="mb-2.5 h-[104px] active:opacity-80"
    >
      <RiseCard color={EXAM_COLOR} className="p-3.5">
      <View className="flex-row items-baseline gap-1.5">
        <Text className="font-bold" style={{ color: theme.text, fontSize: 42, lineHeight: 46, letterSpacing: -1.5 }}>
          {days || (started ? "Last day" : "Today")}
        </Text>
        {days ? <Text className="text-[14px]" style={{ color: theme.textSecondary }}>{unit}</Text> : null}
      </View>
      <Text className="mt-auto text-[15px] font-semibold" style={{ color: theme.text }}>{title}</Text>
      </RiseCard>
    </Pressable>
  );
}
