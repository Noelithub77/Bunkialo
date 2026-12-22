import type { AcademicEvent, AcademicEventCategory, AcademicTermInfo } from "@/types";

/** The hours classes run, in minutes after midnight. */
export const TEACHING_HOURS = { start: 9 * 60, end: 17.5 * 60 } as const;

// Days the college calendar gives no teaching number.
const NO_CLASS: ReadonlySet<AcademicEventCategory> = new Set(["holiday", "sports", "festival"]);

/** Whether classes run on a campus date: between a term's first and last teaching days, and not a day off. */
export function isClassDay(date: string, terms: AcademicTermInfo[], events: AcademicEvent[]) {
  if (!terms.some(({ classes }) => classes && date >= classes.startsOn && date <= classes.endsOn)) return false;
  return !events.some((event) =>
    (NO_CLASS.has(event.category) || (event.category === "exam" && Boolean(event.endDate))) &&
    date >= event.date && date <= (event.endDate ?? event.date));
}
