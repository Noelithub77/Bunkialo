import {
  CATEGORY_META,
  formatRange,
  parseISODate,
} from "@/components/acad-cal/constants";
import { CardGlow } from "@/components/ui/card-glow";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { AcademicEvent } from "@/types";
import { isVisibleAcademicEvent } from "@/utils/academic-event-visibility";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Linking, Pressable, Text, View } from "react-native";

type AcademicEventCardProps = {
  event: AcademicEvent;
  today: string;
  onPress: () => void;
};

const formatRelativeDate = (date: string, currentDate: string): string => {
  const today = parseISODate(currentDate);
  const eventDate = parseISODate(date);
  const days = Math.round(
    (eventDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (days === 0) return "today";
  if (days > 0) return `in ${days}d`;
  return `${Math.abs(days)}d ago`;
};

const formatClock = (value: string): string =>
  new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));

const formatTimedEvent = (event: AcademicEvent): string | null => {
  if (!event.startAt || event.allDay) return null;
  const end = event.endAt ? new Date(event.endAt) : null;
  const time = end
    ? `${formatClock(event.startAt)} - ${formatClock(event.endAt ?? event.startAt)}`
    : formatClock(event.startAt);

  if (!event.endDate) return time;
  return `${formatRange(event)} • ${time}`;
};

export const AcademicEventCard = ({
  event,
  today,
  onPress,
}: AcademicEventCardProps) => {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  if (!isVisibleAcademicEvent(event)) return null;
  const meta = CATEGORY_META[event.category];
  const accent = isDark && event.category === "admin" ? Colors.gray[300] : meta.color;
  const hasDateRange = event.endDate !== undefined && event.endDate !== event.date;
  const timeText = event.origin === "google-calendar"
    ? formatTimedEvent(event)
    : hasDateRange
      ? formatRange(event)
      : null;
  const openCalendar = async (): Promise<void> => {
    if (!event.calendarUrl) {
      onPress();
      return;
    }
    if (await Linking.canOpenURL(event.calendarUrl)) {
      await Linking.openURL(event.calendarUrl);
    }
  };

  return (
    <Pressable
      accessibilityRole={event.calendarUrl ? "link" : "button"}
      accessibilityHint="Open calendar"
      onPress={() => void openCalendar()}
      className="gap-2.5 overflow-hidden rounded-[18px] border px-4 py-3.5 active:opacity-70"
      style={{ backgroundColor: theme.background, borderColor: theme.border }}
    >
      {isDark && <CardGlow color={meta.color} muted />}
      <View className="flex-row items-center gap-2.5">
        <View
          className="h-8 w-8 items-center justify-center rounded-full"
          style={{ backgroundColor: meta.color + "20" }}
        >
          <Ionicons name={meta.icon} size={17} color={accent} />
        </View>
        <Text className="flex-1 text-sm font-semibold" style={{ color: theme.text }}>
          {meta.label}
        </Text>
        <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: meta.color + "1A" }}>
          <Text className="text-[11px] font-semibold" style={{ color: isDark ? accent : theme.text }}>
            {formatRelativeDate(event.date, today)}
          </Text>
        </View>
        <Ionicons
          name={event.calendarUrl ? "open-outline" : "chevron-forward"}
          size={15}
          color={theme.textSecondary}
        />
      </View>
      <Text className="text-[15px] font-medium leading-[21px]" style={{ color: theme.text }}>
        {event.title}
      </Text>
      {timeText && (
        <View className="flex-row items-center gap-1.5">
          <Ionicons name="time-outline" size={14} color={theme.textSecondary} />
          <Text className="shrink text-[13px]" style={{ color: theme.textSecondary }}>
            {timeText}
            {event.isTentative ? " • Tentative" : ""}
          </Text>
        </View>
      )}
      {event.location && (
        <View className="flex-row items-center gap-1.5">
          <Ionicons name="location-outline" size={14} color={theme.textSecondary} />
          <Text className="shrink text-[13px]" style={{ color: theme.textSecondary }}>
            {event.location}
          </Text>
        </View>
      )}
    </Pressable>
  );
};
