import { studentCalendar } from "@/stores/student-calendar";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useRewindStore } from "@/stores/rewind-store";
import { useTimetableStore } from "@/stores/timetable-store";
import { localDate } from "@/utils/clock";
import { buildRewind, freshlyFinished } from "@/utils/rewind";

/** Loads a just finished semester and says whether Rewind should open by itself. It does so once, until it has been seen. */
export async function prepareRewindOpening(now: Date): Promise<boolean> {
  await Promise.all([useAttendanceStore, useRewindStore, useTimetableStore].map(({ persist }) =>
    (persist.hasHydrated() ? undefined : persist.rehydrate())));
  const term = freshlyFinished(studentCalendar().terms, localDate(now));
  if (!term) return false;
  const waiting = () => useAttendanceStore.getState().courses.length > 0 && useRewindStore.getState().seenTerm !== term.id;
  if (!waiting()) return false;
  await useRewindStore.getState().load(term);
  // It may have been opened, or the account signed out, while the semester loaded.
  const { source } = useRewindStore.getState();
  return waiting() && source?.termId === term.id && buildRewind(source, term) !== null;
}
