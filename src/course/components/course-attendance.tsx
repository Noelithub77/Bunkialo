import { AddBunkModal } from "@/components/attendance/add-bunk-modal";
import { AttendanceNoteModal } from "@/components/attendance/attendance-note-modal";
import { BunkCount } from "@/components/attendance/bunk-count";
import { BunkMonth } from "@/components/attendance/bunk-month";
import { SkipForecast } from "@/components/attendance/skip-forecast";
import { SwipeableBunkItem } from "@/components/attendance/swipeable-bunk-item";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useCourseStanding } from "@/hooks/use-course-standing";
import { useBunkStore } from "@/stores/bunk-store";
import type { BunkRecord, CourseAttendance, CourseBunkData } from "@/types";
import { parseRecordDate } from "@/utils/attendance-helpers";
import { localDate } from "@/utils/clock";
import { haptic } from "@/utils/haptics";
import { useMemo, useState } from "react";
import { Text, View } from "react-native";

type Dialog = { kind: "duty-leave" | "presence" | "remove-duty-leave" | "remove-presence"; bunkId: string };

/** Everything about attendance in one course: the standing, what a skip costs and each missed class. */
export function CourseAttendancePanel({ course, bunkData, name, color, adding, onAdded }: {
  course: CourseAttendance | null;
  bunkData: CourseBunkData | undefined;
  name: string;
  color: string;
  /** Whether the form for a bunk typed in by hand is open. */
  adding: boolean;
  onAdded: () => void;
}) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const { attended, total, percent, bunks, count } = useCourseStanding(course, bunkData);
  // One at a time: the Bunks tab stays open underneath, so its shared popups are not used here.
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [now] = useState(() => Date.now());
  const [selected, setSelected] = useState<string | null>(null);

  const byDay = useMemo(() => {
    const days = new Map<string, BunkRecord[]>();
    for (const bunk of bunks) {
      const day = parseRecordDate(bunk.date);
      if (!day) continue;
      const date = localDate(day);
      days.set(date, [...(days.get(date) ?? []), bunk]);
    }
    return new Map([...days].sort(([first], [second]) => second.localeCompare(first)));
  }, [bunks]);
  const rings = useMemo(() => new Map([...byDay].map(([date, missed]) => [
    date,
    missed.map(({ isMarkedPresent, isDutyLeave }) => isMarkedPresent ? Colors.gray[600] : isDutyLeave ? Colors.status.info : color),
  ])), [byDay, color]);

  // It opens on the month of the latest missed class.
  const [month, setMonth] = useState(() => {
    const [latest] = byDay.keys();
    const day = latest ? new Date(`${latest}T00:00:00`) : new Date(now);
    return new Date(day.getFullYear(), day.getMonth(), 1);
  });
  const shown = selected ? byDay.get(selected) ?? [] : [...byDay.values()].flat();

  const markAsDutyLeave = useBunkStore((state) => state.markAsDutyLeave);
  const removeDutyLeave = useBunkStore((state) => state.removeDutyLeave);
  const markAsPresent = useBunkStore((state) => state.markAsPresent);
  const removePresenceCorrection = useBunkStore((state) => state.removePresenceCorrection);
  const updateBunkNote = useBunkStore((state) => state.updateBunkNote);
  const addBunk = useBunkStore((state) => state.addBunk);
  const courseId = bunkData?.courseId;
  const finish = (change: (courseId: string, bunkId: string) => void) => {
    if (courseId && dialog) {
      change(courseId, dialog.bunkId);
      haptic("success");
    }
    setDialog(null);
  };

  return (
    <View>
      <View className="flex-row gap-10">
        {count && <BunkCount {...count} large />}
        {total > 0 && (
          <View>
            <Text className="text-[34px] leading-[38px]" style={{ color: theme.text, letterSpacing: -0.8, fontVariant: ["tabular-nums"] }}>{`${Math.round(percent)}%`}</Text>
            <Text className="mt-0.5 text-[13px]" style={{ color: theme.textSecondary }}>{`${attended} of ${total}`}</Text>
          </View>
        )}
      </View>
      {total > 0 && (
        <View className="mt-7">
          <SkipForecast attended={attended} total={total} />
        </View>
      )}
      <View className="mt-6">
        <BunkMonth
          month={month} rings={rings} selected={selected} now={now}
          onMonth={(next) => {
            haptic("selection");
            setMonth(next);
            setSelected(null);
          }}
          onSelect={(date) => {
            haptic("selection");
            setSelected((current) => current === date ? null : date);
          }}
        />
      </View>
      <View className="mt-4">
        {shown.length === 0 && (
          <Text className="py-2 text-[14px]" style={{ color: theme.textSecondary }}>{selected ? "No bunks this day" : "No bunks yet"}</Text>
        )}
        {shown.map((bunk) => (
          <SwipeableBunkItem
            key={bunk.id} bunk={bunk} attendanceModuleId={course?.attendanceModuleId ?? null}
            onMarkDL={() => setDialog({ kind: "duty-leave", bunkId: bunk.id })}
            onRemoveDL={() => setDialog({ kind: "remove-duty-leave", bunkId: bunk.id })}
            onMarkPresent={() => setDialog({ kind: "presence", bunkId: bunk.id })}
            onRemovePresent={() => setDialog({ kind: "remove-presence", bunkId: bunk.id })}
            onUpdateNote={(note) => courseId && updateBunkNote(courseId, bunk.id, note)}
          />
        ))}
        {shown.length > 0 && (
          <Text className="mt-3 text-center text-[12px]" style={{ color: theme.textSecondary }}>Swipe left for present, right for duty leave</Text>
        )}
      </View>

      {(dialog?.kind === "duty-leave" || dialog?.kind === "presence") && (
        <AttendanceNoteModal
          visible kind={dialog.kind} onClose={() => setDialog(null)}
          onConfirm={(note) => finish((id, bunkId) => (dialog.kind === "presence" ? markAsPresent : markAsDutyLeave)(id, bunkId, note))}
        />
      )}
      {(dialog?.kind === "remove-duty-leave" || dialog?.kind === "remove-presence") && (
        <ConfirmModal
          visible
          title={dialog.kind === "remove-duty-leave" ? "Remove duty leave?" : "Remove present mark?"}
          message="This will count as a bunk again."
          confirmText="Remove" variant="destructive" icon="trash-outline"
          onCancel={() => setDialog(null)}
          onConfirm={() => finish(dialog.kind === "remove-duty-leave" ? removeDutyLeave : removePresenceCorrection)}
        />
      )}
      {adding && courseId && (
        <AddBunkModal
          courseName={name} onClose={onAdded}
          onAdd={(date, timeSlot, note) => {
            addBunk(courseId, { date, description: "Manual entry", timeSlot, note, isDutyLeave: false, dutyLeaveNote: "", isMarkedPresent: false, presenceNote: "" });
            haptic("success");
            onAdded();
          }}
        />
      )}
    </View>
  );
}
