import { BunkMonth } from "@/components/attendance/bunk-month";
import { MissedClassRow } from "@/components/attendance/missed-class-row";
import { RowCard } from "@/components/ui/row-card";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useBunkStore } from "@/stores/bunk-store";
import type { AttendanceRecord } from "@/types";
import {
  isAttendanceRecordCompleted,
  parseRecordDate,
  parseTimeSlot,
  recordsReferToSameSession,
} from "@/utils/attendance-helpers";
import { localDate } from "@/utils/clock";
import { haptic } from "@/utils/haptics";
import { dayLabel } from "@/utils/leave";
import { missedState, startOf } from "@/utils/missed-class";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/text";

interface AbsenceInfo {
  courseId: string;
  courseName: string;
  courseColor: string;
  record: AttendanceRecord;
  timeSlot: string | null;
  isDutyLeave: boolean;
  isMarkedPresent: boolean;
  bunkId: string | null;
}

interface TotalAbsenceCalendarProps {
  onMarkPresent?: (courseId: string, record: AttendanceRecord) => void;
  onMarkDL?: (courseId: string, record: AttendanceRecord) => void;
  onRemoveDL?: (courseId: string, bunkId: string) => void;
  onRemovePresent?: (courseId: string, bunkId: string) => void;
}

/** Every missed class across courses: a month, then its bunks by day. A tapped day shows only that day. */
export function TotalAbsenceCalendar({
  onMarkPresent,
  onMarkDL,
  onRemoveDL,
  onRemovePresent,
}: TotalAbsenceCalendarProps) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const attendanceCourses = useAttendanceStore((state) => state.courses);
  const bunkCourses = useBunkStore((state) => state.courses);
  const hiddenCourses = useBunkStore((state) => state.hiddenCourses);
  const [now] = useState(() => Date.now());
  const [month, setMonth] = useState(() => new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const absencesByDay = useMemo(() => {
    const byDay = new Map<string, AbsenceInfo[]>();
    for (const course of attendanceCourses) {
      if (hiddenCourses[course.courseId]) continue;
      const bunkCourse = bunkCourses.find((item) => item.courseId === course.courseId);
      for (const record of course.records) {
        if (record.status !== "Absent" || !isAttendanceRecordCompleted(record)) continue;
        const day = parseRecordDate(record.date);
        if (!day) continue;
        const bunk = bunkCourse?.bunks.find((item) => recordsReferToSameSession(item, record));
        const date = localDate(day);
        const absences = byDay.get(date) ?? [];
        absences.push({
          courseId: course.courseId,
          courseName: bunkCourse?.config?.alias || course.courseName,
          courseColor: bunkCourse?.config?.color || Colors.courseColors[0],
          record,
          timeSlot: parseTimeSlot(record.date),
          isDutyLeave: bunk?.isDutyLeave ?? false,
          isMarkedPresent: bunk?.isMarkedPresent ?? false,
          bunkId: bunk?.id ?? null,
        });
        byDay.set(date, absences);
      }
    }
    for (const absences of byDay.values()) {
      absences.sort((a, b) => a.record.startTime.localeCompare(b.record.startTime, undefined, { numeric: true }));
    }
    return byDay;
  }, [attendanceCourses, bunkCourses, hiddenCourses]);

  const rings = useMemo(
    () => new Map([...absencesByDay].map(([date, absences]) => [
      date,
      absences.map(({ courseColor, isDutyLeave, isMarkedPresent }) =>
        isMarkedPresent ? Colors.gray[600] : isDutyLeave ? Colors.status.info : courseColor),
    ])),
    [absencesByDay],
  );

  const monthKey = localDate(month).slice(0, 7);
  const days = selectedDate
    ? absencesByDay.has(selectedDate) ? [selectedDate] : []
    : [...absencesByDay.keys()].filter((date) => date.startsWith(monthKey)).sort((a, b) => b.localeCompare(a));

  return (
    <View>
      <BunkMonth
        tall month={month} rings={rings} selected={selectedDate} now={now}
        onMonth={(next) => {
          haptic("selection");
          setMonth(next);
          setSelectedDate(null);
        }}
        onSelect={(date) => {
          haptic("selection");
          setSelectedDate((current) => current === date ? null : date);
        }}
      />

      <View className="mt-4 gap-[18px]">
        {days.length === 0 && (
          <Text className="py-4 text-center text-[14px]" style={{ color: theme.textSecondary }}>{selectedDate ? "No bunks this day" : "No bunks this month"}</Text>
        )}
        {days.map((date) => (
          <View key={date} className="gap-2">
            <Text accessibilityRole="header" className="px-0.5 text-[14px] font-semibold" style={{ color: theme.text, opacity: 0.85 }}>
              {dayLabel(new Date(`${date}T00:00:00`).getTime())}
            </Text>
            <RowCard>
              {(absencesByDay.get(date) ?? []).map((absence) => {
                const { courseId, record, bunkId, isMarkedPresent } = absence;
                return (
                  <MissedClassRow
                    key={`${courseId}-${record.sessionId}`}
                    state={missedState(absence)} title={absence.courseName} time={startOf(absence.timeSlot)} dot={absence.courseColor}
                    onPresent={() => onMarkPresent?.(courseId, record)}
                    onDutyLeave={() => onMarkDL?.(courseId, record)}
                    onUndo={() => {
                      if (bunkId) (isMarkedPresent ? onRemovePresent : onRemoveDL)?.(courseId, bunkId);
                    }}
                  >
                    {record.remarks ? <Text className="text-[13px]" style={{ color: theme.textSecondary }}>{record.remarks}</Text> : null}
                  </MissedClassRow>
                );
              })}
            </RowCard>
          </View>
        ))}
      </View>
    </View>
  );
}
