import type { AcademicTermInfo, AttendanceTerm, PortalAttendanceStatus } from "@/types";

const FEWEST_CLASSES = 5;
/** How long the dashboard keeps offering a finished semester. */
const FRESH_DAYS = 21;
const DAY = 86_400_000;
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The attendance the institute asks for, in percent. */
export const TARGET = 80;

export interface RewindCourse {
  code: string;
  name: string;
  /** The portal's own counts, which leave duty leave out. */
  total: number;
  attended: number;
  faculty: string[];
  sessions: { date: string; start: string; end: string; status: PortalAttendanceStatus }[];
}

/** What the portal holds about one finished semester. */
export interface RewindSource {
  termId: AcademicTermInfo["id"];
  fetchedAt: number;
  courses: RewindCourse[];
  /** Approved leaves. The address and phone number stay out, because pages are shared. */
  trips: { from: string; to: string; reason: string }[];
}

export interface Rewind {
  term: string;
  /** Exact to two decimals, so 79.6 is not taken for 80. */
  percent: number;
  bunks: number;
  classes: number;
  /** Best attendance first. */
  courses: { name: string; lecturer: string | null; percent: number; bunks: number; held: number }[];
  months: { name: string; percent: number }[];
  streak: { count: number; from: string; to: string; ended: boolean };
  /** Bunks by when the class started, to the nearest half hour, most first. */
  times: { minute: number; bunks: number }[];
  /** Bunks the student could still have taken with every course at the target. */
  spare: number;
  /** The lecturers whose classes the student was in most, most first. */
  lecturers: { name: string; classes: number }[];
  /** The longest stretch between two attended classes on one day, with nothing skipped in between. */
  wait: { from: number; to: number; date: string } | null;
  weekdays: { name: string; bunks: number; held: number }[];
  /** The most classes attended in one day. */
  longestDay: { classes: number; dates: string[] };
  /** Days with classes. Monday is 0. */
  days: { week: number; weekday: number; perfect: boolean }[];
  freeHours: number;
  dutyMonths: { name: string; count: number }[];
  trips: { label: string; reason: string; days: number }[];
}

const INDIA_OFFSET = 5.5 * 60 * 60 * 1000;
const lastClassDay = ({ classes, endDate }: AcademicTermInfo) => classes?.endsOn ?? endDate;
const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY;
/** Monday is 0. */
const weekdayOf = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
const monthOf = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1] ?? "";
export const dayText = (date: string) => `${Number(date.slice(8, 10))} ${monthOf(date)}`;

/** A semester that ended in the last few weeks. */
export const freshlyFinished = (terms: AcademicTermInfo[], today: string) =>
  terms.find((term) => {
    const days = (Date.parse(today) - Date.parse(lastClassDay(term))) / DAY;
    return days >= 0 && days <= FRESH_DAYS;
  });

/** The semester whose classes ended last. The running one is never looked back on. */
export const lastFinishedTerm = (terms: AcademicTermInfo[], today: string) =>
  terms.filter((term) => lastClassDay(term) <= today)
    .sort((a, b) => lastClassDay(b).localeCompare(lastClassDay(a))).at(0);

/** The portal calls "odd-2026-27" "2026-27 Odd". */
export const portalTermFor = (terms: AttendanceTerm[], id: AcademicTermInfo["id"]) => {
  const [half, ...years] = id.split("-");
  return terms.find(({ name }) => name.trim().toLowerCase() === `${years.join("-")} ${half}`);
};

/** Teachers still correct attendance around the end, so a copy from then is read again after a day. */
export const isRewindStale = ({ fetchedAt }: RewindSource, term: AcademicTermInfo, now: number) =>
  fetchedAt < Date.parse(term.endDate) + 7 * DAY && now - fetchedAt > DAY;

/** The portal holds a few afternoon classes as 3:30 in the morning. */
const minuteOf = (time: string) => {
  const [hour = 0, minute = 0] = time.split(":").map(Number);
  return (hour < 8 ? hour + 12 : hour) * 60 + minute;
};

function tripLabel(from: string, to: string) {
  const month = (date: string) => monthOf(date).slice(0, 3);
  if (from === to) return `${Number(to.slice(8))} ${month(to)}`;
  const start = month(from) === month(to) ? `${Number(from.slice(8))}` : `${Number(from.slice(8))} ${month(from)}`;
  return `${start} to ${Number(to.slice(8))} ${month(to)}`;
}

function countBy<T>(items: T[], key: (item: T) => string) {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count }));
}

/** The portal writes both "Dr. Name" and "Dr Name". */
const personName = (name: string) => name.trim().replace(/^Dr\.?\s*/i, "Dr ");

export function buildRewind({ courses, trips }: RewindSource, term: AcademicTermInfo): Rewind | null {
  const ranked = courses.filter(({ sessions }) => sessions.length)
    .map((course) => ({
      ...course,
      faculty: course.faculty.map(personName),
      percent: course.total ? Math.round((course.attended * 100) / course.total) : 100,
      bunks: course.sessions.filter(({ status }) => status === "ABSENT").length,
    }))
    .sort((a, b) => b.percent - a.percent || b.sessions.length - a.sessions.length);
  const all = ranked
    .flatMap(({ sessions }) => sessions.map((session) => ({
      ...session, date: session.date.slice(0, 10), minute: minuteOf(session.start), bunked: session.status === "ABSENT",
    })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.minute - b.minute);
  if (all.length < FEWEST_CLASSES) return null;

  const streak = { count: 0, from: "", to: "", ended: false };
  let run = 0;
  let from = "";
  for (const { bunked, date } of all) {
    if (bunked) {
      if (run === streak.count) streak.ended = true;
      run = 0;
      continue;
    }
    if (!run) from = date;
    run += 1;
    if (run > streak.count) Object.assign(streak, { count: run, from, to: date, ended: false });
  }

  const bunked = all.filter((item) => item.bunked);
  // Teachers open attendance a few minutes early or late, so 9:23 is the 9:30 class.
  const times = countBy(bunked, ({ minute }) => `${Math.round(minute / 30) * 30}`)
    .map(({ name, count }) => ({ minute: Number(name), bunks: count })).sort((a, b) => b.bunks - a.bunks || a.minute - b.minute);
  const dayName = ({ date }: { date: string }) => WEEKDAYS[weekdayOf(date)];
  const cameTo = ({ status }: { status: PortalAttendanceStatus }) => status === "PRESENT" || status === "LATE";
  const attendedDays = countBy(all.filter(cameTo), ({ date }) => date);
  // Best attendance comes first, so on a tie the lecturer whose classes were missed least wins.
  const lecturers = countBy(ranked.flatMap(({ faculty, sessions }) => sessions.filter(cameTo).flatMap(() => faculty)), (name) => name)
    .sort((a, b) => b.count - a.count).map(({ name, count }) => ({ name, classes: count }));
  let wait: Rewind["wait"] = null;
  all.forEach((next, index) => {
    const last = all[index - 1];
    if (!last || last.date !== next.date || !cameTo(last) || !cameTo(next)) return;
    const from = minuteOf(last.end);
    if (next.minute - from > (wait ? wait.to - wait.from : 0)) wait = { from, to: next.minute, date: next.date };
  });
  const longest = Math.max(0, ...attendedDays.map(({ count }) => count));
  const imperfect = new Set(bunked.map(({ date }) => date));
  const monday = dayNumber(all[0].date) - weekdayOf(all[0].date);
  // Duty leave and excused classes count neither for nor against the student.
  const counted = all.filter(({ status }) => status !== "DUTY_LEAVE" && status !== "EXCUSED");
  const total = ranked.reduce((sum, course) => sum + course.total, 0);
  return {
    term: term.shortTitle,
    percent: total ? Math.round((ranked.reduce((sum, { attended }) => sum + attended, 0) * 10_000) / total) / 100 : 100,
    bunks: bunked.length,
    classes: all.length,
    courses: ranked.map(({ name, faculty, percent, bunks, sessions }) => ({ name, lecturer: faculty[0] ?? null, percent, bunks, held: sessions.length })),
    months: countBy(counted, ({ date }) => monthOf(date))
      .filter(({ count }) => count >= FEWEST_CLASSES)
      .map(({ name, count }) => ({
        name, percent: Math.round(((count - bunked.filter(({ date }) => monthOf(date) === name).length) * 100) / count),
      })),
    streak,
    times,
    spare: ranked.reduce((sum, course) => sum + Math.max(0, course.attended - Math.ceil((course.total * TARGET) / 100)), 0),
    lecturers,
    wait,
    weekdays: countBy(all, dayName).map(({ name, count }) => ({ name, held: count, bunks: bunked.filter((item) => dayName(item) === name).length })),
    longestDay: { classes: longest, dates: attendedDays.filter(({ count }) => count === longest).map(({ name }) => name) },
    days: [...new Set(all.map(({ date }) => date))].map((date) => ({
      week: Math.floor((dayNumber(date) - monday) / 7), weekday: weekdayOf(date), perfect: !imperfect.has(date),
    })),
    freeHours: Math.round(bunked.reduce((sum, { minute, end }) => sum + Math.max(0, minuteOf(end) - minute), 0) / 60),
    dutyMonths: countBy(all.filter(({ status }) => status === "DUTY_LEAVE"), ({ date }) => monthOf(date)),
    trips: [...trips].sort((a, b) => a.from.localeCompare(b.from))
      .map(({ from, to, reason }) => ({ label: tripLabel(from, to), reason: reason.trim(), days: dayNumber(to) - dayNumber(from) + 1 })),
  };
}

/** The semester to announce late, between 9 am and 9 pm, when its last evening went by without a notice. */
export function lateRewindTerm(terms: AcademicTermInfo[], now: number, told: readonly (string | null)[]): AcademicTermInfo | null {
  const india = new Date(now + INDIA_OFFSET);
  const hour = india.getUTCHours();
  if (hour < 9 || hour >= 21) return null;
  const term = freshlyFinished(terms, india.toISOString().slice(0, 10));
  if (!term || told.includes(term.id)) return null;
  return now >= Date.parse(`${lastClassDay(term)}T18:00:00+05:30`) ? term : null;
}

/** The notice for 6 pm on the last day of classes, once that is less than a month away. */
export function rewindNotice(terms: AcademicTermInfo[], now: number): { id: string; date: number; termId: AcademicTermInfo["id"]; term: string } | null {
  for (const { id, classes, shortTitle } of terms) {
    if (!classes) continue;
    const date = Date.parse(`${classes.endsOn}T18:00:00+05:30`);
    // The date is part of the id, so a changed calendar replaces the old notice.
    if (date > now && date - now < 30 * DAY) return { id: `rewind:${id}:${classes.endsOn}`, date, termId: id, term: shortTitle };
  }
  return null;
}
