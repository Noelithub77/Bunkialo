import { CardGlow } from "@/components/ui/card-glow";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { resolveDashboardEventRoute } from "@/course/utils/event-route";
import { useBunkStore } from "@/stores/bunk-store";
import { useCourseLinkStore } from "@/stores/course-link-store";
import { Toast } from "@/components/shared/ui/molecules/toast";
import type { TimelineEvent } from "@/types";
import { extractCourseName } from "@/utils/course-name";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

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
  const bunkCourses = useBunkStore((state) => state.courses);
  const linkedCourseKey = useCourseLinkStore((state) =>
    state.identities.find(
      (identity) => identity.lmsCourseId === String(event.course.id),
    )?.key,
  );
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
  const fallbackColor =
    Colors.courseColors[event.course.id % Colors.courseColors.length];
  const courseColor =
    bunkCourses.find(
      (course) =>
        course.courseId === linkedCourseKey ||
        course.courseId === String(event.course.id),
    )
      ?.config?.color || fallbackColor;

  const accent = isPastDue ? Colors.status.danger : courseColor;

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
      className={isPastDue
        ? "gap-2.5 rounded-[18px] border px-4 py-3.5 active:opacity-70"
        : "gap-2 overflow-hidden rounded-2xl px-3 py-3 active:opacity-70"}
      style={{
        backgroundColor: isDark || isPastDue ? theme.background : accent + "09",
        borderColor: isPastDue ? Colors.status.danger : undefined,
      }}
    >
      {isDark && !isPastDue && <CardGlow color={accent} muted />}
      <View className="flex-row items-center gap-2.5">
        <View
          className={isPastDue ? "h-8 w-8 items-center justify-center rounded-full" : undefined}
          style={isPastDue ? { backgroundColor: accent + "20" } : undefined}
        >
          <Ionicons name="document-text-outline" size={17} color={accent} />
        </View>
        <View className="flex-1 flex-row flex-wrap items-center justify-between gap-2">
          <Text
            className={isPastDue ? "flex-1 text-sm font-semibold" : "grow shrink text-[12px] font-medium"}
            style={{ color: isPastDue ? theme.text : isDark ? accent : theme.textSecondary }}
          >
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
                color: isDark || isPastDue ? accent : theme.text,
                letterSpacing: 0.25,
              }}
            >
              {dueText}
            </Text>
          </Pressable>
        </View>
      </View>

      <Text
        className={isPastDue ? "text-[15px] font-medium leading-[21px]" : "ml-[26px] text-[14px] leading-5"}
        style={{ color: isDark && !isPastDue ? "#C6C6C6" : theme.text }}
      >
        {event.activityname}
      </Text>

      <View className="flex-row items-center justify-between gap-3" style={{ marginLeft: isPastDue ? 0 : 26 }}>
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
    </Pressable>
  );
};
