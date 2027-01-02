import { useBunkStore } from "@/stores/bunk-store";
import { useRewindStore } from "@/stores/rewind-store";
import { localDate } from "@/utils/clock";
import { buildRewind, lastFinishedTerm } from "@/utils/rewind";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useStudentCalendar } from "@/stores/student-calendar";

/** The last finished semester, using the student's own course names. */
export function useRewind(now: Date) {
  const term = lastFinishedTerm(useStudentCalendar().terms, localDate(now));
  const source = useRewindStore((state) => state.source);
  const failed = useRewindStore((state) => state.failed);
  const load = useRewindStore((state) => state.load);
  const configured = useBunkStore((state) => state.courses);
  const [hydrated, setHydrated] = useState(() => useRewindStore.persist.hasHydrated());
  useEffect(() => useRewindStore.persist.onFinishHydration(() => setHydrated(true)), []);
  const retry = useCallback(() => { if (term) void load(term); }, [load, term]);
  useEffect(() => { if (hydrated) retry(); }, [hydrated, retry]);

  const own = source && source.termId === term?.id ? source : null;
  const rewind = useMemo(() => {
    if (!own || !term) return null;
    const alias = new Map(configured.map(({ config }) => [config?.courseCode, config?.alias]));
    return buildRewind({ ...own, courses: own.courses.map((course) => ({ ...course, name: alias.get(course.code) || course.name })) }, term);
  }, [own, term, configured]);

  // A saved copy is shown even when reading it again fails.
  const state = rewind ? "ready" as const : failed ? "failed" as const : own || !term ? "empty" as const : "loading" as const;
  return { rewind, termId: term?.id ?? null, state, retry };
}
