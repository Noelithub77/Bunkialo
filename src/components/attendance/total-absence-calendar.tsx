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
import { dayLabel, monthLabel } from "@/utils/leave";
import { missedState, startOf } from "@/utils/missed-class";
import { useMemo, useState } from "react";
import { Text, View } from "react-native";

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

/** "Tue 22 Dec" */
const fullDay = (date: string, now: number) => {
  const time = new Date(`${date}T00:00:00`).getTime();
  return `${dayLabel(time)} ${monthLabel(time, now)}`;
};
const countBunks = (absences: AbsenceInfo[]) =>
  absences.filter(({ isDutyLeave, isMarkedPresent }) => !isDutyLeave && !isMarkedPresent).length;

/** Every missed class across courses, month by month. */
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

  const total = countBunks([...absencesByDay.values()].flat());
  const monthKey = localDate(month).slice(0, 7);
  const inMonth = countBunks([...absencesByDay].flatMap(([date, absences]) => date.startsWith(monthKey) ? absences : []));
  const selectedAbsences = selectedDate ? absencesByDay.get(selectedDate) ?? [] : [];

  return (
    <View>
      <BunkMonth
        month={month} rings={rings} selected={selectedDate} now={now}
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

      {selectedDate ? (
        <View className="mt-5">
          <Text className="mb-1 text-[16px] font-bold" style={{ color: theme.text }}>{fullDay(selectedDate, now)}</Text>
          {selectedAbsences.length === 0 && (
            <Text className="py-2 text-[14px]" style={{ color: theme.textSecondary }}>No bunks</Text>
          )}
          {selectedAbsences.length > 0 && (
            <View className="mt-2">
              <RowCard>
                {selectedAbsences.map((absence) => {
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
          )}
        </View>
      ) : (
        <View className="mt-5 flex-row gap-10">
          {[["This month", inMonth], ["All bunks", total]].map(([label, count]) => (
            <View key={label}>
              <Text className="text-[26px] font-bold" style={{ color: theme.text, fontVariant: ["tabular-nums"] }}>{count}</Text>
              <Text className="text-[13px]" style={{ color: theme.textSecondary }}>{label}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
