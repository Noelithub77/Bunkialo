import { AddBunkModal } from "@/components/attendance/add-bunk-modal";
import { AttendanceNoteModal } from "@/components/attendance/attendance-note-modal";
import { BunkMonth } from "@/components/attendance/bunk-month";
import { MissedClassRow } from "@/components/attendance/missed-class-row";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import { RowCard } from "@/components/ui/row-card";
import { Colors } from "@/constants/theme";
import { AttendanceArc } from "@/course/components/attendance-arc";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useCourseStanding } from "@/hooks/use-course-standing";
import { useBunkStore } from "@/stores/bunk-store";
import type { BunkRecord, CourseAttendance, CourseBunkData } from "@/types";
import { parseRecordDate } from "@/utils/attendance-helpers";
import { localDate } from "@/utils/clock";
import { haptic } from "@/utils/haptics";
import { missedLook, missedState, startOf } from "@/utils/missed-class";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { TextInput, View } from "react-native";
import { appFont, Text } from "@/components/ui/text";

type Dialog = { kind: "duty-leave" | "presence" | "remove-duty-leave" | "remove-presence"; bunkId: string };

/** "Tue 15 Dec 2026 10AM - 11AM" becomes "15 Dec". */
const shortDate = (date: string) => /\d{1,2}\s+[A-Z][a-z]{2}/i.exec(date)?.[0] ?? date;

/** Why a class was marked, and a note that saves when the field or the row closes. */
function BunkNote({ bunk, onSave }: { bunk: BunkRecord; onSave: (note: string) => void }) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const [note, setNote] = useState(bunk.note);
  const save = useEffectEvent(() => {
    if (note !== bunk.note) onSave(note);
  });
  useEffect(() => () => save(), []);
  const reason = bunk.isMarkedPresent ? bunk.presenceNote : bunk.isDutyLeave ? bunk.dutyLeaveNote : "";
  return (
    <>
      {reason ? <Text className="text-[14px]" style={{ color: missedLook(missedState(bunk), isDark).color }}>{reason}</Text> : null}
      <TextInput
        accessibilityLabel="Note" placeholder="Add a note" placeholderTextColor={theme.textSecondary}
        value={note} onChangeText={setNote} onBlur={() => note !== bunk.note && onSave(note)} multiline
        className="min-h-[48px] rounded-lg border px-3.5 py-3 text-[14px]" style={{ ...appFont, borderColor: theme.border, color: theme.text }}
      />
    </>
  );
}

/** Attendance in one course: where it stands, a month of rings and each missed class. */
export function CourseAttendancePanel({ course, bunkData, name, adding, onAdded }: {
  course: CourseAttendance | null;
  bunkData: CourseBunkData | undefined;
  name: string;
  /** Whether the form for a bunk typed in by hand is open. */
  adding: boolean;
  onAdded: () => void;
}) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const standing = useCourseStanding(course, bunkData);
  const { bunks } = standing;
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
  const rings = useMemo(
    () => new Map([...byDay].map(([date, missed]) => [date, missed.map((bunk) => missedLook(missedState(bunk), isDark).color)])),
    [byDay, isDark],
  );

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
      <AttendanceArc standing={standing} />
      <View className="mt-8">
        <BunkMonth
          month={month} rings={rings} strength={0.75} selected={selected} now={now}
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
      <View className="mt-5">
        {shown.length === 0 ? (
          <Text className="py-2 text-center text-[14px]" style={{ color: theme.textSecondary }}>{selected ? "No bunks this day" : "No bunks yet"}</Text>
        ) : (
          <RowCard>
            {shown.map((bunk) => (
              <MissedClassRow
                key={bunk.id} state={missedState(bunk)} title={shortDate(bunk.date)} time={startOf(bunk.timeSlot)}
                hasNote={Boolean(bunk.note || bunk.presenceNote || bunk.dutyLeaveNote)}
                onPresent={() => setDialog({ kind: "presence", bunkId: bunk.id })}
                onDutyLeave={() => setDialog({ kind: "duty-leave", bunkId: bunk.id })}
                onUndo={() => setDialog({ kind: bunk.isMarkedPresent ? "remove-presence" : "remove-duty-leave", bunkId: bunk.id })}
              >
                <BunkNote bunk={bunk} onSave={(note) => courseId && updateBunkNote(courseId, bunk.id, note)} />
              </MissedClassRow>
            ))}
          </RowCard>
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
