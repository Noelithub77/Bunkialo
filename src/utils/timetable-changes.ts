import { term } from "@/data/timetable";
import { timesOverlap, timetableTimeToMinutes as minutes } from "@/stores/timetable-store-helpers";
import type {
  AttendanceRecord, ClassTime, CourseAttendance, DayOfWeek, TimetableChange, TimetableDecision,
  TimetablePreferences, TimetableSlot,
} from "@/types";
import { pendingPeriods, type ResolvedTimetable } from "./published-timetable";
import { getStartOfIsoWeekUtcMs, minutesToTime, parseTimeToMinutes } from "./timetable-inference";

type Attendance = Pick<CourseAttendance, "courseId" | "termId"> & {
  records: Pick<AttendanceRecord, "termId" | "exactDate" | "startTime" | "endTime">[];
};
type Observation = ClassTime & { courseId: string };
type Move = TimetableChange["moves"][number];

const duration = (time: ClassTime) => minutes(time.endTime) - minutes(time.startTime);
const near = (a: ClassTime, b: ClassTime) =>
  a.dayOfWeek === b.dayOfWeek && Math.abs(minutes(a.startTime) - minutes(b.startTime)) <= 30;
const overlaps = (a: ClassTime, b: ClassTime) =>
  a.dayOfWeek === b.dayOfWeek && timesOverlap(a.startTime, a.endTime, b.startTime, b.endTime);

const isWeekday = (day: number): day is DayOfWeek => day >= 1 && day <= 5;

function clock(value: string) {
  if (!value) return null;
  const text = value.trim();
  return /^(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(text)
    ? minutes(text) : parseTimeToMinutes(text);
}

function attendanceWeeks(slots: TimetableSlot[], attendance: Attendance[], now: Date) {
  const weeks = new Map<string, { monday: number; observations: Observation[] }>();
  const ids = new Set(slots.map((slot) => slot.courseId));
  for (const { courseId, termId, records } of attendance) {
    if (!ids.has(courseId)) continue;
    for (const record of records) {
      if (record.termId !== termId) continue;
      const date = record.exactDate?.slice(0, 10);
      if (!date || date < term.startsOn || date > term.endsOn) continue;
      const midnight = new Date(date + "T00:00:00Z");
      if (!Number.isFinite(midnight.getTime()) || midnight.toISOString().slice(0, 10) !== date) continue;
      const dayOfWeek = midnight.getUTCDay();
      if (!isWeekday(dayOfWeek)) continue;
      const start = clock(record.startTime);
      const end = clock(record.endTime);
      if (start === null || end === null || end <= start) continue;
      // Portal dates and clock times are campus local, including on devices abroad.
      if (Date.parse(date + "T" + minutesToTime(end) + ":00+05:30") > now.getTime()) continue;
      const monday = getStartOfIsoWeekUtcMs(midnight.getTime());
      const key = termId + ":" + monday;
      const week = weeks.get(key) ?? { monday, observations: [] };
      week.observations.push({ courseId, dayOfWeek, startTime: minutesToTime(start), endTime: minutesToTime(end) });
      weeks.set(key, week);
    }
  }
  return [...weeks.values()].sort((a, b) => b.monday - a.monday);
}

function makeChange(profile: ResolvedTimetable, moves: Move[]): TimetableChange {
  // Keep decisions stable across aliases, attendance refreshes and portal id changes.
  const keys = moves.map(({ from, to }) => [
    from.id, from.endTime, from.sessionType, from.faculty, from.room,
    to.dayOfWeek, to.startTime, to.endTime,
  ].join("/")).sort();
  return { id: [profile.semester, profile.branch, profile.batch, ...keys].join("|"), moves };
}

function exchange(from: TimetableSlot, other: TimetableSlot): Move {
  const { dayOfWeek, startTime, endTime } = other;
  return { from, to: { dayOfWeek, startTime, endTime } };
}

function detectChanges(
  profile: ResolvedTimetable, slots: TimetableSlot[], attendance: Attendance[], now: Date,
) {
  const suggestions = new Map<string, TimetableChange>();
  const seenMoves = new Set<string>();
  const returned = new Set<string>();

  for (const { observations } of attendanceWeeks(slots, attendance, now)) {
    // A more recent normal class rules out an older exception for that period.
    const normal = new Set(slots.filter((slot) =>
      observations.some((row) => row.courseId === slot.courseId && near(row, slot)),
    ));
    for (const slot of normal) returned.add(slot.id);
    const unexpected = observations.filter((row) =>
      !slots.some((slot) => slot.courseId === row.courseId && near(row, slot)),
    );
    const visitors = new Map<TimetableSlot, string>();
    const moves = new Map<string, Map<string, TimetableChange>>();
    for (const row of unexpected) {
      const targets = slots.filter((slot) => near(row, slot) && Math.abs(duration(row) - duration(slot)) <= 15);
      if (targets.length === 1) {
        const target = targets[0];
        const prior = visitors.get(target);
        visitors.set(target, prior === undefined || prior === row.courseId ? row.courseId : "");
      }

      // For a lone move the original period must be identifiable. Prefer the same weekday.
      const compatible = slots.filter((slot) => slot.courseId === row.courseId &&
        Math.abs(duration(row) - duration(slot)) <= 15);
      const sameDay = compatible.filter((slot) => slot.dayOfWeek === row.dayOfWeek);
      const candidates = (sameDay.length ? sameDay : compatible).filter((slot) => !normal.has(slot));
      if (candidates.length !== 1 || returned.has(candidates[0].id)) continue;
      const from = candidates[0];
      const end = minutes(row.startTime) + duration(from);
      if (end >= 24 * 60) continue;
      const to = { dayOfWeek: row.dayOfWeek, startTime: row.startTime, endTime: minutesToTime(end) };
      if (slots.some((slot) => slot !== from && overlaps(to, slot))) continue;
      const change = makeChange(profile, [{ from, to }]);
      const proposals = moves.get(from.id) ?? new Map<string, TimetableChange>();
      proposals.set(change.id, change);
      moves.set(from.id, proposals);
    }

    const swaps = new Map<TimetableSlot, TimetableSlot[]>();
    for (const [slot, visitor] of visitors) {
      if (returned.has(slot.id) || !visitor) continue;
      swaps.set(slot, slots.filter((other) => other.courseId === visitor &&
        visitors.get(other) === slot.courseId && !returned.has(other.id) && duration(slot) === duration(other)));
    }
    for (const [slot, matches] of swaps) {
      const other = matches[0];
      if (matches.length !== 1 || swaps.get(other)?.length !== 1 || slot.id > other.id) continue;
      const change = makeChange(profile, [exchange(slot, other), exchange(other, slot)]);
      suggestions.set(change.id, change);
    }
    for (const proposals of moves.values()) {
      if (proposals.size !== 1) continue;
      for (const change of proposals.values()) {
        if (seenMoves.has(change.id)) suggestions.set(change.id, change);
        seenMoves.add(change.id);
      }
    }
  }
  return suggestions;
}

export function decideChange(
  preferences: TimetablePreferences, change: TimetableChange, decision: TimetableDecision,
): TimetablePreferences {
  const moves = change.moves.map(({ from, to }) => ({ slotId: from.id, to }));
  return {
    ...preferences,
    changes: { ...preferences.changes, [change.id]: { decision, moves } },
  };
}

// A declined proposal must not block a different change to the same class.
export function availableChanges(
  changes: TimetableChange[], saved: TimetablePreferences["changes"] = {},
) {
  const active = changes.filter((change) => saved[change.id]?.decision === "apply");
  return changes.filter((change) => !active.some((other) => other.id !== change.id &&
    other.moves.some((a) => change.moves.some((b) => a.from.id === b.from.id || overlaps(a.to, b.to))),
  ));
}

export function resolveTimetableChanges(
  profile: ResolvedTimetable, original: TimetableSlot[], attendance: Attendance[],
  saved: TimetablePreferences["changes"] = {}, now = new Date(),
) {
  if (!profile.schedule || !original.length) return { slots: original, reviews: [] };
  const detected = detectChanges(profile, original, attendance, now);
  const choices: TimetableChange[] = [];
  for (const [id, { moves }] of Object.entries(saved)) {
    const current: Move[] = [];
    for (const { slotId, to } of moves) {
      const from = original.find((slot) => slot.id === slotId);
      if (from) current.push({ from, to });
    }
    if (current.length !== moves.length || makeChange(profile, current).id !== id) continue;
    detected.delete(id);
    choices.push({ id, moves: current });
  }
  // Revalidate saved destinations after a section change or a published schedule correction.
  const valid = [...choices, ...detected.values()].filter((change) =>
    !change.moves.some(({ to }) =>
      original.some((slot) => !change.moves.some((move) => move.from === slot) && overlaps(slot, to)) ||
      (profile.lunch && timesOverlap(to.startTime, to.endTime, profile.lunch.startTime, profile.lunch.endTime)) ||
      pendingPeriods(profile, to.dayOfWeek).some((p) => timesOverlap(to.startTime, to.endTime, p.startTime, p.endTime)),
    ),
  );
  const reviews = availableChanges(valid, saved);
  const applied = new Map<string, ClassTime>();
  for (const change of reviews) {
    if (saved[change.id]?.decision !== "apply") continue;
    for (const { from, to } of change.moves) applied.set(from.id, to);
  }
  const slots = original.map((slot) => {
    const time = applied.get(slot.id);
    return time ? { ...slot, ...time } : slot;
  });
  return { slots, reviews };
}
