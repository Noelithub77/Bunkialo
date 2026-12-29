export const IST = 330 * 60_000;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Workers run in UTC. This date's local getters read as the clock on campus, which the shared helpers expect. */
export const campusDate = (at = Date.now()): Date => new Date(at + IST);

export const campusDay = (at = Date.now()): string => campusDate(at).toISOString().slice(0, 10);

/** "Tuesday 2026-12-29 14:30", always campus time. */
export const campusTime = (at: number | null): string | null => {
  if (at === null) return null;
  const date = campusDate(at);
  return `${WEEKDAYS[date.getUTCDay()]} ${date.toISOString().slice(0, 16).replace("T", " ")}`;
};

/** Reads "2026-12-29T14:30" as campus time. */
export const fromCampusTime = (value: string): number => Date.parse(`${value}:00+05:30`);

/** Minutes after midnight as "14:30". */
export const timeText = (minute: number): string =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;

export const weekdayName = (day: number): string => WEEKDAYS[day];
