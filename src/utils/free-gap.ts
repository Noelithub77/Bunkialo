import type { TimetableSlot } from "@/types";
import { minuteOf, nowMinute } from "./clock";

const SHORTEST_GAP_MINUTES = 20;

export interface FreeGap {
  /** The minute of the day the next class starts. */
  until: number;
  next: TimetableSlot;
  /** The printed room of the class before the gap. */
  lastRoom: string;
}

/** The free time between two of today's classes. The minutes before the next class belong to its countdown. */
export function freeGap(slots: TimetableSlot[], now: Date): FreeGap | null {
  const minute = nowMinute(now);
  const today = slots
    .filter(({ dayOfWeek }) => dayOfWeek === now.getDay())
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  if (today.some(({ startTime, endTime }) => minuteOf(startTime) <= minute && minute < minuteOf(endTime))) return null;
  const last = today.findLast(({ endTime }) => minuteOf(endTime) <= minute);
  const next = today.find(({ startTime }) => minuteOf(startTime) > minute);
  if (!last || !next) return null;
  const until = minuteOf(next.startTime);
  return until - minute >= SHORTEST_GAP_MINUTES ? { until, next, lastRoom: last.room ?? "" } : null;
}
