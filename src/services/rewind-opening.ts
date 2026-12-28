import { ACADEMIC_TERMS } from "@/data/acad-cal";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useRewindStore } from "@/stores/rewind-store";
import { localDate } from "@/utils/clock";
import { buildRewind, freshlyFinished } from "@/utils/rewind";

/** Loads a just finished semester and says whether Rewind should open by itself. It does so once, until it has been seen. */
export async function prepareRewindOpening(now: Date): Promise<boolean> {
  const term = freshlyFinished(ACADEMIC_TERMS, localDate(now));
  if (!term) return false;
  await Promise.all([useAttendanceStore, useRewindStore].map(({ persist }) =>
    (persist.hasHydrated() ? undefined : persist.rehydrate())));
  const waiting = () => useAttendanceStore.getState().courses.length > 0 && useRewindStore.getState().seenTerm !== term.id;
  if (!waiting()) return false;
  await useRewindStore.getState().load(term);
  // It may have been opened, or the account signed out, while the semester loaded.
  const { source } = useRewindStore.getState();
  return waiting() && source?.termId === term.id && buildRewind(source, term) !== null;
}
