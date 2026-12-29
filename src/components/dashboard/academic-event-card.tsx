import { CardGlow } from "@/components/ui/card-glow";
import {
  CATEGORY_META,
  formatRange,
} from "@/components/acad-cal/constants";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { AcademicEvent } from "@/types";
import { isVisibleAcademicEvent } from "@/utils/academic-event-visibility";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Linking, Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

type AcademicEventCardProps = {
  event: AcademicEvent;
  onPress: () => void;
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

  if (!event.endDate || event.endDate === event.date) return time;
  return `${formatRange(event)} • ${time}`;
};

export const AcademicEventCard = ({
  event,
  onPress,
}: AcademicEventCardProps) => {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  if (!isVisibleAcademicEvent(event)) return null;
  const meta = CATEGORY_META[event.category];
  const accent = event.category === "admin" ? theme.textSecondary : meta.color;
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
      className="flex-row items-center gap-2.5 overflow-hidden rounded-2xl px-3 py-3 active:opacity-70"
      style={{ backgroundColor: isDark ? theme.background : meta.color + "09" }}
    >
      {isDark && <CardGlow color={meta.color} muted />}
      <View className="self-start pt-0.5">
        <Ionicons name={meta.icon} size={17} color={accent} />
      </View>
      <View className="flex-1 gap-1">
        <Text className="text-[12px] font-medium leading-[18px]" style={{ color: isDark ? accent : theme.textSecondary }}>
          {meta.label}
        </Text>
        <Text className="text-[14px] leading-5" style={{ color: isDark ? "#C6C6C6" : theme.text }}>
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
      </View>
      <Ionicons
        name={event.calendarUrl ? "open-outline" : "chevron-forward"}
        size={15}
        color={theme.textSecondary}
      />
    </Pressable>
  );
};
