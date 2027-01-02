import {
  addDays,
  formatShortDate,
  formatWeekday,
  parseISODate,
  toISODate,
} from "@/components/acad-cal/constants";
import { AcademicEventCard } from "@/components/dashboard/academic-event-card";
import { Colors } from "@/constants/theme";
import { useAcademicCalendarStore } from "@/stores/academic-calendar-store";
import { useAcademicCalendarFeedStore } from "@/stores/academic-calendar-feed-store";
import { useStudentCalendar } from "@/stores/student-calendar";
import type {
  AcademicEvent,
  AcademicEventOverride,
  TimelineEvent,
} from "@/types";
import { getAcademicEventsForWindow } from "@/utils/academic-calendar-window";
import { isVisibleAcademicEvent } from "@/utils/academic-event-visibility";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { EventCard } from "./event-card";

type TimelineSectionProps = {
  events: TimelineEvent[];
};

type TimelineItem =
  | { kind: "lms"; event: TimelineEvent }
  | { kind: "academic"; event: AcademicEvent };

const mergeBaseEvent = (
  event: AcademicEvent,
  override: AcademicEventOverride | undefined,
): AcademicEvent | null => {
  if (override?.hidden) return null;

  const { hidden: _hidden, ...eventOverride } = override ?? {};
  return { ...event, ...eventOverride };
};

const getAcademicEventsForDashboard = (
  events: AcademicEvent[],
  overrides: Record<string, AcademicEventOverride>,
  customEvents: AcademicEvent[],
  startDate: string,
): AcademicEvent[] => {
  const endDate = toISODate(addDays(parseISODate(startDate), 6));
  const baseEvents = events.flatMap((event) => {
    const merged = mergeBaseEvent(event, overrides[event.id]);
    return merged ? [merged] : [];
  });

  return getAcademicEventsForWindow(
    [...baseEvents, ...customEvents],
    startDate,
    endDate,
  );
};

const groupByDate = (
  events: TimelineEvent[],
  academicEvents: AcademicEvent[],
  windowStart: string,
): Map<string, TimelineItem[]> => {
  const groups = new Map<string, TimelineItem[]>();

  events.forEach((event) => {
    const date = new Date(event.timesort * 1000);
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, "0");
    const day = `${date.getDate()}`.padStart(2, "0");
    const key = `${year}-${month}-${day}`;

    const existing = groups.get(key) || [];
    groups.set(key, [...existing, { kind: "lms", event }]);
  });

  academicEvents.forEach((event) => {
    const date = event.date < windowStart ? windowStart : event.date;
    const existing = groups.get(date) || [];
    groups.set(date, [...existing, { kind: "academic", event }]);
  });

  return groups;
};

export const TimelineSection = ({ events }: TimelineSectionProps) => {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const { overrides, customEvents } = useAcademicCalendarStore();
  const { events: collegeEvents } = useStudentCalendar();
  const googleEvents = useAcademicCalendarFeedStore((state) => state.googleEvents);
  const [windowStart, setWindowStart] = useState(() => toISODate(new Date()));

  useFocusEffect(useCallback(() => {
    let timer: ReturnType<typeof setTimeout>;
    function updateDay() {
      const now = new Date();
      setWindowStart(toISODate(now));
      const midnight = new Date(now).setHours(24, 0, 0, 0);
      timer = setTimeout(updateDay, midnight - now.getTime());
    }
    updateDay();
    return () => clearTimeout(timer);
  }, []));

  const academicEvents = getAcademicEventsForDashboard(
    collegeEvents,
    overrides,
    [...customEvents, ...googleEvents].filter(isVisibleAcademicEvent),
    windowStart,
  );

  const grouped = groupByDate(events, academicEvents, windowStart);
  const groupedEntries = Array.from(grouped.entries()).sort(([first], [second]) =>
    first.localeCompare(second),
  );

  if (groupedEntries.length === 0) {
    return (
      <View className="items-center py-8">
        <Text className="text-sm" style={{ color: theme.textSecondary }}>
          No upcoming events
        </Text>
      </View>
    );
  }

  const tomorrow = toISODate(addDays(parseISODate(windowStart), 1));
  return (
    <View className="gap-6">
      {groupedEntries.map(([date, dateEvents]) => {
        const relativeDay = date === windowStart ? "Today" : date === tomorrow ? "Tomorrow" : null;
        return (
          <View key={date} className="gap-3">
            <View accessibilityRole="header" className="flex-row items-center gap-2.5">
              <View className="h-2 w-2 rounded-full" style={{ backgroundColor: Colors.accent }} />
              <Text className="flex-1 text-sm font-semibold" style={{ color: theme.text }}>
                {relativeDay ?? formatWeekday(date)}
              </Text>
              <Text className="text-xs" style={{ color: theme.textSecondary }}>
                {relativeDay ? `${formatWeekday(date)}, ` : ""}{formatShortDate(date)}
              </Text>
            </View>
            <View className="flex-row pl-1">
              <View className="mr-3 w-px" style={{ backgroundColor: theme.border }} />
              <View className="flex-1 gap-1.5">
                {dateEvents.map((item) =>
                  item.kind === "lms" ? (
                    <EventCard key={item.event.id} event={item.event} />
                  ) : (
                    <AcademicEventCard
                      key={item.event.id}
                      event={item.event}
                      onPress={() => router.push("/acad-cal")}
                    />
                  ),
                )}
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
};
