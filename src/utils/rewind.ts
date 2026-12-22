import type { AcademicTermInfo, CourseAttendance } from "@/types";

const FEWEST_CLASSES = 5;
/** How long the dashboard keeps offering a finished semester. */
const FRESH_DAYS = 21;
const DAY = 86_400_000;

export interface Rewind {
  term: AcademicTermInfo;
  /** False while the semester is still running. */
  finished: boolean;
  classes: number;
  courses: number;
  bunks: number;
  /** Bunks from Monday to Saturday. */
  weekdays: number[];
  mostBunked: { name: string; count: number } | null;
  best: { name: string; percent: number } | null;
  /** The most classes in a row without a bunk. */
  streak: number;
  percent: number;
}

export type RewindCourse = Pick<CourseAttendance, "courseName" | "attended" | "totalSessions"> & {
  records: Pick<CourseAttendance["records"][number], "exactDate" | "startTime" | "status">[];
};

const lastClassDay = ({ classes, endDate }: AcademicTermInfo) => classes?.endsOn ?? endDate;

/** A semester that ended in the last few weeks. */
export const freshlyFinished = (terms: AcademicTermInfo[], today: string) =>
  terms.find((term) => {
    const days = (Date.parse(today) - Date.parse(lastClassDay(term))) / DAY;
    return days >= 0 && days <= FRESH_DAYS;
  });

function rewindTerm(term: AcademicTermInfo, courses: RewindCourse[], today: string): Rewind | null {
  const all = courses
    .flatMap(({ records, courseName }) => records.map((record) => ({ ...record, courseName })))
    .filter(({ status }) => status !== "Unknown")
    .sort((a, b) => `${a.exactDate}${a.startTime}`.localeCompare(`${b.exactDate}${b.startTime}`));
  if (all.length < FEWEST_CLASSES) return null;

  const weekdays = [0, 0, 0, 0, 0, 0];
  const missed = new Map<string, number>();
  let streak = 0;
  let run = 0;
  for (const { status, exactDate, courseName } of all) {
    if (status !== "Absent") {
      run += 1;
      streak = Math.max(streak, run);
      continue;
    }
    run = 0;
    const day = new Date(`${exactDate.slice(0, 10)}T00:00:00Z`).getUTCDay();
    if (day > 0) weekdays[day - 1] += 1;
    missed.set(courseName, (missed.get(courseName) ?? 0) + 1);
  }
  const [mostBunked] = [...missed].sort((a, b) => b[1] - a[1]);
  const counted = courses.filter(({ totalSessions }) => totalSessions >= FEWEST_CLASSES)
    .map(({ courseName, attended, totalSessions }) => ({ name: courseName, percent: Math.round((attended * 100) / totalSessions) }))
    .sort((a, b) => b.percent - a.percent);
  const total = courses.reduce((sum, { totalSessions }) => sum + totalSessions, 0);
  const attended = courses.reduce((sum, course) => sum + course.attended, 0);
  return {
    term,
    finished: today >= lastClassDay(term),
    classes: all.length,
    courses: courses.length,
    bunks: [...missed.values()].reduce((sum, count) => sum + count, 0),
    weekdays,
    mostBunked: mostBunked ? { name: mostBunked[0], count: mostBunked[1] } : null,
    best: counted[0] ?? null,
    streak,
    percent: total ? Math.round((attended * 100) / total) : 0,
  };
}

/** The last finished semester with saved classes, or the running one when there is none. */
export function buildRewind(courses: RewindCourse[], terms: AcademicTermInfo[], today: string): Rewind | null {
  const byTerm = new Map<AcademicTermInfo, RewindCourse[]>();
  for (const course of courses) {
    // The portal's own term ids say nothing about dates, so the first class decides.
    const date = course.records[0]?.exactDate.slice(0, 10);
    const term = date ? terms.find(({ startDate, endDate }) => date >= startDate && date <= endDate) : undefined;
    if (term) byTerm.set(term, [...(byTerm.get(term) ?? []), course]);
  }
  const rewinds = [...byTerm]
    .sort(([a], [b]) => b.startDate.localeCompare(a.startDate))
    .flatMap(([term, own]) => rewindTerm(term, own, today) ?? []);
  return rewinds.find(({ finished }) => finished) ?? rewinds[0] ?? null;
}

/** The notice for 6 pm on the last day of classes, once that is less than a month away. */
export function rewindNotice(terms: AcademicTermInfo[], now: number): { id: string; date: number; term: string } | null {
  for (const { id, classes, shortTitle } of terms) {
    if (!classes) continue;
    const date = Date.parse(`${classes.endsOn}T18:00:00+05:30`);
    // The date is part of the id, so a changed calendar replaces the old notice.
    if (date > now && date - now < 30 * DAY) return { id: `rewind:${id}:${classes.endsOn}`, date, term: shortTitle };
  }
  return null;
}
