import { CardGlow } from "@/components/ui/card-glow";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { resolveDashboardEventRoute } from "@/course/utils/event-route";
import { Toast } from "@/components/shared/ui/molecules/toast";
import type { TimelineEvent } from "@/types";
import { extractCourseName } from "@/utils/course-name";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";

type EventCardProps = {
  event: TimelineEvent;
  isOverdue?: boolean;
};

const formatRelativeTime = (timestamp: number, nowMs: number): string => {
  const diff = timestamp * 1000 - nowMs;
  const absDiff = Math.abs(diff);

  const minutes = Math.floor(absDiff / (1000 * 60));
  const hours = Math.floor(absDiff / (1000 * 60 * 60));
  const days = Math.floor(absDiff / (1000 * 60 * 60 * 24));

  if (diff < 0) {
    if (days > 0) return `${days}d overdue`;
    if (hours > 0) return `${hours}h overdue`;
    return `${minutes}m overdue`;
  }

  if (days > 0) return `in ${days}d`;
  if (hours > 0) return `in ${hours}h`;
  return `in ${minutes}m`;
};

const formatRelativeTimeWithSeconds = (
  timestamp: number,
  nowMs: number,
): string => {
  const diff = timestamp * 1000 - nowMs;
  const absDiffSeconds = Math.floor(Math.abs(diff) / 1000);
  const minutes = Math.floor(absDiffSeconds / 60);
  const seconds = absDiffSeconds % 60;
  const secondsText = seconds.toString().padStart(2, "0");

  if (diff < 0) {
    return `${minutes}:${secondsText} overdue`;
  }
  return `in ${minutes}:${secondsText}`;
};

const formatDetailedRelativeTime = (
  timestamp: number,
  nowMs: number,
): string => {
  const diff = timestamp * 1000 - nowMs;
  const absDiffSeconds = Math.floor(Math.abs(diff) / 1000);
  const days = Math.floor(absDiffSeconds / 86400);
  const hours = Math.floor((absDiffSeconds % 86400) / 3600);
  const minutes = Math.floor((absDiffSeconds % 3600) / 60);
  const seconds = absDiffSeconds % 60;
  const secondsText = seconds.toString().padStart(2, "0");

  if (days > 0) {
    return diff < 0
      ? `${days}d ${hours}h ${minutes}m ${secondsText}s overdue`
      : `in ${days}d ${hours}h ${minutes}m ${secondsText}s`;
  }
  if (hours > 0) {
    return diff < 0
      ? `${hours}h ${minutes}m ${secondsText}s overdue`
      : `in ${hours}h ${minutes}m ${secondsText}s`;
  }
  return formatRelativeTimeWithSeconds(timestamp, nowMs);
};

const formatTime = (timestamp: number): string => {
  const date = new Date(timestamp * 1000);
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
};

export const EventCard = ({ event, isOverdue }: EventCardProps) => {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showPreciseCountdown, setShowPreciseCountdown] = useState(false);
  const isPastDue = isOverdue || event.overdue;
  const msToDue = event.timesort * 1000 - nowMs;
  const isWithinNextHour = msToDue > 0 && msToDue <= 60 * 60 * 1000;
  const dueText = isWithinNextHour
    ? formatRelativeTimeWithSeconds(event.timesort, nowMs)
    : showPreciseCountdown
      ? formatDetailedRelativeTime(event.timesort, nowMs)
      : formatRelativeTime(event.timesort, nowMs);
  const rawCourseName = event.course.fullname || event.course.shortname || "";
  const courseName = extractCourseName(rawCourseName) || "Course";
  const accent = isPastDue ? theme.dangerInk : isDark ? Colors.yellow : theme.amberInk;

  const openOnLms = async () => {
    if (!event.url?.trim()) {
      Toast.show("No LMS link available for this event", { type: "error" });
      return;
    }
    try {
      const canOpen = await Linking.canOpenURL(event.url);
      if (!canOpen) {
        throw new Error("Unsupported URL");
      }
      await Linking.openURL(event.url);
    } catch {
      Toast.show("Could not open LMS link", { type: "error" });
    }
  };

  const openCourseResources = () => {
    const route = resolveDashboardEventRoute(event);
    if (route.type === "unresolved") {
      Toast.show("Could not resolve course for this event", {
        type: "error",
      });
      return;
    }

    if (route.type === "assignment") {
      router.push({
        pathname: "/course/[courseid]/assignment/[assignmentid]",
        params: {
          courseid: route.courseId,
          assignmentid: route.assignmentId,
          fallbackDueAt: String(event.timesort * 1000),
        },
      });
      return;
    }

    router.push({
      pathname: "/course/[courseid]",
      params: { courseid: route.courseId },
    });
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <Pressable
      onPress={openCourseResources}
      className="overflow-hidden rounded-[18px] border active:opacity-70"
      style={{
        backgroundColor: theme.background,
        borderColor: isPastDue ? Colors.status.danger : theme.border,
      }}
    >
      {isDark && <CardGlow color={accent} muted />}
      <View className="flex-row items-start gap-3 p-4">
        <View
          className="h-10 w-10 items-center justify-center rounded-full border"
          style={{ backgroundColor: accent + "14", borderColor: accent + "30" }}
        >
          <Ionicons name="document-text-outline" size={20} color={accent} />
        </View>
        <View className="flex-1 gap-1.5">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="grow shrink text-[13px] font-medium" style={{ color: accent }}>
              {courseName}
            </Text>
            <Pressable
              className="rounded-full px-2.5 py-1"
              style={{ backgroundColor: accent + "1A" }}
              onPress={(pressedEvent) => {
                pressedEvent.stopPropagation();
                if (!isWithinNextHour) {
                  setShowPreciseCountdown((prev) => !prev);
                }
              }}
            >
              <Text
                className="text-[11px] font-semibold"
                style={{
                  color: accent,
                  letterSpacing: 0.25,
                }}
              >
                {dueText}
              </Text>
            </Pressable>
          </View>
          <Text className="text-base font-semibold leading-[22px]" style={{ color: isDark ? Colors.gray[200] : theme.text }}>
            {event.activityname}
          </Text>
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-1 flex-row items-center gap-1.5">
              <Ionicons name="time-outline" size={14} color={theme.textSecondary} />
              <Text
                className="text-[13px] font-medium"
                style={{ color: theme.textSecondary }}
                numberOfLines={1}
              >
                {formatTime(event.timesort)}
              </Text>
            </View>

            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Open in LMS"
              hitSlop={6}
              className="rounded-full border px-3 py-1.5 active:opacity-70"
              style={{ borderColor: isPastDue ? Colors.status.danger + "66" : theme.border }}
              onPress={(pressedEvent) => {
                pressedEvent.stopPropagation();
                void openOnLms();
              }}
            >
              <View className="flex-row items-center gap-1.5">
                <Text
                  className="text-xs font-semibold"
                  style={{ color: theme.text }}
                >
                  LMS
                </Text>
                <Ionicons
                  name="open-outline"
                  size={12}
                  color={theme.textSecondary}
                />
              </View>
            </Pressable>
          </View>
        </View>
      </View>
    </Pressable>
  );
};
