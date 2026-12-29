import type { TimetableSlot } from "@/types";
import { campusDate, campusMidnight, campusWeekday, DAY, MINUTE } from "@/utils/campus-day";
import { minuteOf } from "@/utils/clock";

const STEP_MINUTES = 30;
const SAME_MOMENT_MINUTES = 10;
/** How long after a planned moment a sync still counts as that one. */
const LATE_MINUTES = 10;

export interface ClassCheckInput {
  slots: TimetableSlot[];
  classDay: (date: string) => boolean;
  /** This phone's own delay, so a whole batch does not ask the college at the same second. */
  delay: number;
}

/** Every start and end, and each half hour between them. A class that follows at once shares one moment. */
function dayMinutes(slots: TimetableSlot[]): number[] {
  const edges: number[] = [];
  for (const minute of slots.flatMap((slot) => [minuteOf(slot.startTime), minuteOf(slot.endTime)]).sort((a, b) => a - b)) {
    if (minute - (edges.at(-1) ?? -Infinity) < SAME_MOMENT_MINUTES) edges.pop();
    edges.push(minute);
  }
  return edges.flatMap((edge, index) => {
    const next = edges[index + 1] ?? edge;
    const minutes = [edge];
    for (let minute = edge + STEP_MINUTES; next - minute >= SAME_MOMENT_MINUTES; minute += STEP_MINUTES) minutes.push(minute);
    return minutes;
  });
}

/** When to ask the college for news on the class days from this one on. */
export function classChecks({ slots, classDay, delay }: ClassCheckInput, now: number, days = 1): number[] {
  return Array.from({ length: days }, (_, index) => campusMidnight(now) + index * DAY)
    .filter((midnight) => classDay(campusDate(midnight)))
    .flatMap((midnight) => dayMinutes(slots.filter((slot) => slot.dayOfWeek === campusWeekday(midnight)))
      .map((minute) => midnight + minute * MINUTE + delay));
}

export const isClassCheckDue = (input: ClassCheckInput, now: number): boolean =>
  classChecks(input, now).some((time) => time <= now && now - time < LATE_MINUTES * MINUTE);

/** One to five minutes, always the same for one phone. */
export const checkDelay = (phone: string): number => {
  let hash = 0;
  for (const letter of phone) hash = (hash * 31 + letter.charCodeAt(0)) % 240;
  return MINUTE + hash * 1000;
};
