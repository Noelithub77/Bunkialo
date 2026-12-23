import { haptic } from "@/utils/haptics";
import { CourseCardHeader } from "@/components/attendance/course-card-header";
import { AttendanceGrid, type GridCell } from "@/components/attendance/attendance-grid";
import { SkipForecast } from "@/components/attendance/skip-forecast";
import { SwipeableBunkItem } from "@/components/attendance/swipeable-bunk-item";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { CardGlow } from "@/components/ui/card-glow";
import { CalendarTheme, Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { filterPastBunks, selectCourseStats } from "@/stores/bunk-store";
import type {
  AttendanceRecord,
  AttendanceStatus,
  BunkRecord,
  CourseAttendance,
  CourseBunkData,
  MarkedDates,
} from "@/types";
import {
  filterCompletedAttendanceRecords,
  getRecordKeyVariants,
} from "@/utils/attendance-helpers";
import { summarizeAttendance } from "@/utils/attendance-summary";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Calendar, type DateData } from "@/components/ui/lazy-calendar";

interface UnifiedCourseCardProps {
  course: CourseAttendance | null;
  bunkData: CourseBunkData | undefined;
  isEditMode: boolean;
  onEdit: () => void;
  onAddBunk: () => void;
  onMarkDL: (bunkId: string) => void;
  onRemoveDL: (bunkId: string) => void;
  onMarkPresent: (bunkId: string) => void;
  onRemovePresent: (bunkId: string) => void;
  onUpdateNote: (bunkId: string, note: string) => void;
}

const getCurrentBufferColor = (buffer: number): string => {
  if (buffer > 0) return Colors.status.success;
  if (buffer < 0) return Colors.status.danger;
  return Colors.status.warning;
};

const MONTH_TO_NUMBER: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

type DayKey = string;

const toDayKey = (
  raw: string,
  fallbackYear: number = new Date().getFullYear(),
): DayKey | null => {
  const cleaned = raw.trim();
  if (!cleaned) return null;

  const isoMatch = cleaned.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${year}-${month}-${day}`;
  }

  const dayMonthYearMatch = cleaned.match(
    /(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/,
  );
  if (dayMonthYearMatch) {
    const [, day, monthRaw, year] = dayMonthYearMatch;
    const month = MONTH_TO_NUMBER[monthRaw.toLowerCase()];
    if (!month) return null;
    return `${year}-${month}-${day.padStart(2, "0")}`;
  }

  const dayMonthMatch = cleaned.match(/(\d{1,2})\s+([A-Za-z]{3})\b/);
  if (dayMonthMatch) {
    const [, day, monthRaw] = dayMonthMatch;
    const month = MONTH_TO_NUMBER[monthRaw.toLowerCase()];
    if (!month) return null;
    return `${fallbackYear}-${month}-${day.padStart(2, "0")}`;
  }

  const date = new Date(cleaned);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const parseBunkDateKey = (dateStr: string): string | null => {
  return toDayKey(dateStr);
};

// status to color
const getStatusColor = (status: AttendanceStatus): string => {
  switch (status) {
    case "Present":
      return Colors.status.success;
    case "Absent":
      return Colors.status.danger;
    case "Late":
      return Colors.status.warning;
    case "Excused":
      return Colors.status.info;
    case "Duty Leave":
      return Colors.status.info;
    case "Unknown":
      return Colors.status.unknown;
  }
};

// calendar marks absence + unresolved unknown dates, list filtering remains DL-only
const buildMarkedDates = (
  records: AttendanceRecord[],
  bunks: BunkRecord[],
  selectedDate: string | null,
): MarkedDates => {
  const marked: MarkedDates = {};
  const dutyLeaveDays = new Set<string>();

  for (const bunk of bunks) {
    if (!bunk.isDutyLeave) continue;
    const date = parseBunkDateKey(bunk.date);
    if (!date) continue;
    dutyLeaveDays.add(date);
  }

  const pushDot = (date: string, color: string) => {
    const existing = marked[date] ?? { dots: [] };
    marked[date] = {
      ...existing,
      dots: [{ key: `${date}-${color}`, color }],
    };
  };

  for (const record of records) {
    if (
      record.status === "Present" ||
      record.status === "Late" ||
      record.status === "Excused"
    ) {
      continue;
    }

    const date = toDayKey(record.date);
    if (!date) continue;
    if (dutyLeaveDays.has(date)) continue;

    pushDot(date, getStatusColor(record.status));
  }

  for (const date of dutyLeaveDays) {
    // If a day has DL, show blue only for that day.
    pushDot(date, Colors.status.info);
  }

  // mark selected date
  if (selectedDate) {
    const existing = marked[selectedDate] ?? { dots: [] };
    marked[selectedDate] = {
      ...existing,
      selected: true,
    };
  }

  return marked;
};

/** One square for each class, oldest first, with the student's own corrections applied. */
const buildGridCells = (records: AttendanceRecord[], bunks: BunkRecord[]): GridCell[] => {
  const bunkByKey = new Map(bunks.flatMap((bunk) => getRecordKeyVariants(bunk).map((key) => [key, bunk] as const)));
  return [...records].reverse().flatMap((record) => {
    const date = toDayKey(record.date);
    if (!date) return [];
    const bunk = getRecordKeyVariants(record).map((key) => bunkByKey.get(key)).find(Boolean);
    const status = record.status === "Present" || bunk?.isMarkedPresent ? "Present"
      : bunk?.isDutyLeave ? "Duty Leave"
      : record.status === "Unknown" && bunk ? "Absent" : record.status;
    return [{
      key: record.sessionId, date, label: `${record.date}, ${status}`,
      color: getStatusColor(status), attended: status === "Present",
    }];
  });
};

const getMostRecentDate = (records: AttendanceRecord[]): string | null => {
  const filtered = records.filter(
    (record) => record.status === "Absent" || record.status === "Unknown",
  );
  let mostRecent: string | null = null;
  let mostRecentTime = 0;
  for (const record of filtered) {
    const date = toDayKey(record.date);
    if (!date) continue;
    const time = new Date(date).getTime();
    if (time > mostRecentTime) {
      mostRecentTime = time;
      mostRecent = date;
    }
  }
  return mostRecent;
};

export function UnifiedCourseCard({
  course,
  bunkData,
  isEditMode,
  onEdit,
  onAddBunk,
  onMarkDL,
  onRemoveDL,
  onMarkPresent,
  onRemovePresent,
  onUpdateNote,
}: UnifiedCourseCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showFullSemMetric, setShowFullSemMetric] = useState(true);
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const calTheme = isDark ? CalendarTheme.dark : CalendarTheme.light;

  const isCustomCourse = bunkData?.isCustomCourse ?? false;
  const courseAlias =
    bunkData?.config?.alias || course?.courseName || "Custom Course";
  const courseColor = bunkData?.config?.color;
  const isConfigured = bunkData?.isConfigured && bunkData?.config;

  // attendance stats (past only) - only for LMS courses
  const pastRecords = useMemo(
    () => (course ? filterCompletedAttendanceRecords(course.records) : []),
    [course],
  );
  const bunkKeys = useMemo(() => {
    const keys = new Set<string>();
    if (!bunkData) return keys;
    for (const bunk of bunkData.bunks) {
      for (const key of getRecordKeyVariants(bunk)) {
        keys.add(key);
      }
    }
    return keys;
  }, [bunkData]);

  const displayRecords = useMemo(
    () =>
      pastRecords.filter(
        (record) =>
          record.status !== "Unknown" ||
          !getRecordKeyVariants(record).some((key) => bunkKeys.has(key)),
      ),
    [pastRecords, bunkKeys],
  );

  const pastBunks = useMemo(
    () => (bunkData ? filterPastBunks(bunkData.bunks) : []),
    [bunkData],
  );
  const summary = useMemo(
    () => summarizeAttendance(pastRecords, pastBunks),
    [pastRecords, pastBunks],
  );
  const { totalSessions, attended, percentage } = summary;

  // bunk stats
  const stats = bunkData
    ? selectCourseStats(
        bunkData,
        course
          ? {
              totalSessions,
              attendedSessions: attended,
            }
          : undefined,
      )
    : null;
  const bunksByDay = useMemo(() => {
    const byDay = new Map<DayKey, BunkRecord[]>();
    for (const bunk of pastBunks) {
      const dayKey = parseBunkDateKey(bunk.date);
      if (!dayKey) continue;
      const existing = byDay.get(dayKey) ?? [];
      existing.push(bunk);
      byDay.set(dayKey, existing);
    }
    return byDay;
  }, [pastBunks]);
  const displayedBunks = useMemo(() => {
    if (!selectedDate) return pastBunks;
    return bunksByDay.get(selectedDate) ?? [];
  }, [bunksByDay, pastBunks, selectedDate]);

  // bunks display
  const heuristicBunksLeft = stats?.heuristicBunksLeft ?? 0;
  const currentBuffer = stats?.bufferTo80Now ?? null;
  const hasCurrentBuffer = currentBuffer !== null;
  const showingFullSemMetric = !hasCurrentBuffer || showFullSemMetric;
  const currentMetricColor = !isConfigured
    ? theme.textSecondary
    : hasCurrentBuffer && currentBuffer !== null
      ? getCurrentBufferColor(currentBuffer)
      : heuristicBunksLeft < 0
        ? Colors.status.danger
        : heuristicBunksLeft <= 3
          ? Colors.status.warning
          : Colors.status.success;
  const heuristicMetricColor = !isConfigured
    ? theme.textSecondary
    : heuristicBunksLeft < 0
      ? Colors.status.danger
      : heuristicBunksLeft <= 3
        ? Colors.status.warning
        : Colors.status.success;
  const metricColor = showingFullSemMetric
    ? heuristicMetricColor
    : currentMetricColor;
  const metric = isConfigured
    ? {
        value: showingFullSemMetric ? heuristicBunksLeft : currentBuffer,
        caption: showingFullSemMetric ? "full sem" : "from 80%",
        color: metricColor,
      }
    : null;

  // calendar data - duty leave dates only
  const markedDates = useMemo(
    () => buildMarkedDates(displayRecords, pastBunks, selectedDate),
    [displayRecords, pastBunks, selectedDate],
  );
  const gridCells = useMemo(() => buildGridCells(pastRecords, pastBunks), [pastRecords, pastBunks]);
  const initialDate = useMemo(
    () => getMostRecentDate(displayRecords),
    [displayRecords],
  );

  const handleCardPress = () => {
    if (isEditMode) {
      onEdit();
    } else {
      setExpanded(!expanded);
    }
  };

  const toggleDate = (date: string) => {
    haptic("selection");
    setSelectedDate((prev) => (prev === date ? null : date));
  };

  const handleMetricPress = () => {
    if (!hasCurrentBuffer) return;
    haptic("selection");
    setShowFullSemMetric((prev) => !prev);
  };

  const handleOpenAttendancePortal = () => {
    void Linking.openURL("https://attendance.iiitkottayam.ac.in/student");
  };

  const handleOpenResources = () => {
    if (!course?.lmsCourseId) {
      Toast.show("No LMS course id found for resources", { type: "error" });
      return;
    }

    router.push({
      pathname: "/course/[courseid]",
      params: { courseid: course.lmsCourseId },
    });
  };

  const links = [
    { label: "Add bunk", icon: "add", onPress: onAddBunk },
    ...(course?.lmsCourseId ? [{ label: "Materials", icon: "folder-open-outline", onPress: handleOpenResources } as const] : []),
    ...(course?.attendanceCourseId ? [{ label: "Portal", icon: "open-outline", onPress: handleOpenAttendancePortal } as const] : []),
  ] as const;

  return (
    <View
      className="overflow-hidden rounded-[20px] border"
      style={{ backgroundColor: theme.background, borderColor: theme.border, borderLeftWidth: 3, borderLeftColor: courseColor ?? theme.border }}
    >
      {isDark && courseColor ? <CardGlow color={courseColor} muted /> : null}
      <CourseCardHeader
        name={courseAlias} custom={isCustomCourse} attended={attended} total={totalSessions} percent={percentage}
        metric={metric} editing={isEditMode} expanded={expanded}
        onPress={handleCardPress} onMetric={handleMetricPress} onSetup={onEdit}
      />
      {expanded && !isEditMode && (
        <View className="px-4 pb-4">
          <View className="mb-4 h-px" style={{ backgroundColor: theme.border }} />

          {totalSessions > 0 && <SkipForecast attended={attended} total={totalSessions} />}

          {gridCells.length > 0 && (
            <AttendanceGrid
              cells={gridCells}
              selectedDate={selectedDate}
              outline={theme.text}
              onSelect={toggleDate}
            />
          )}

          <Calendar
            markingType="multi-dot"
            markedDates={markedDates}
            initialDate={selectedDate ?? initialDate ?? undefined}
            onDayPress={(day: DateData) => toggleDate(day.dateString)}
            enableSwipeMonths
            hideExtraDays
            theme={{
              calendarBackground: calTheme.calendarBackground,
              dayTextColor: calTheme.dayTextColor,
              textDisabledColor: calTheme.textDisabledColor,
              monthTextColor: calTheme.monthTextColor,
              arrowColor: calTheme.arrowColor,
              todayTextColor: calTheme.todayTextColor,
              textDayFontSize: 14,
              textMonthFontSize: 14,
              textMonthFontWeight: "600",
            }}
          />

          {displayedBunks.length > 0 && (
            <View className="mt-2 gap-0">
              {displayedBunks.map((bunk) => (
                <SwipeableBunkItem
                  key={bunk.id}
                  bunk={bunk}
                  attendanceModuleId={course?.attendanceModuleId ?? null}
                  onMarkDL={() => onMarkDL(bunk.id)}
                  onRemoveDL={() => onRemoveDL(bunk.id)}
                  onMarkPresent={() => onMarkPresent(bunk.id)}
                  onRemovePresent={() => onRemovePresent(bunk.id)}
                  onUpdateNote={(note) => onUpdateNote(bunk.id, note)}
                />
              ))}
            </View>
          )}

          {selectedDate && displayedBunks.length === 0 && (
            <Text
              className="mt-2 text-center text-[13px]"
              style={{ color: theme.textSecondary }}
            >
              No bunks on this day
            </Text>
          )}

          {displayedBunks.length > 0 && !selectedDate && (
            <Text className="mt-2 text-center text-[11px]" style={{ color: theme.textSecondary }}>
              Swipe left for present, right for duty leave
            </Text>
          )}

          <View className="mt-4 flex-row flex-wrap gap-2">
            {links.map(({ label, icon, onPress }) => (
              <Pressable
                key={label} accessibilityRole="button" onPress={onPress}
                className="h-11 flex-1 flex-row items-center justify-center gap-1.5 rounded-full border px-3 active:opacity-60"
                style={{ borderColor: theme.border }}
              >
                <Ionicons name={icon} size={16} color={theme.textSecondary} />
                <Text className="text-[13px] font-semibold" style={{ color: theme.text }}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
