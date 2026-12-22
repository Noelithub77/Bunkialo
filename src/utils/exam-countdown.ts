import type { AcademicEvent } from "@/types";

const DAYS_AHEAD = 14;
const DAY = 86_400_000;

export interface ExamCountdown {
  title: "Mid sems" | "End sems";
  /** Days to the first exam, or to the last one once they have started. */
  days: number;
  started: boolean;
}

/** The mid or end sems within two weeks. Repeat exams are left out, since few people write them. */
export function examCountdown(events: AcademicEvent[], today: string): ExamCountdown | null {
  const daysTo = (date: string) => Math.round((Date.parse(date) - Date.parse(today)) / DAY);
  const [next] = events
    .filter(({ category, title, date, endDate }) =>
      category === "exam" && /^(mid|end) sem/i.test(title) && daysTo(date) <= DAYS_AHEAD && daysTo(endDate ?? date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!next) return null;
  const started = daysTo(next.date) <= 0 && Boolean(next.endDate);
  return {
    title: /^mid/i.test(next.title) ? "Mid sems" : "End sems",
    days: daysTo(started ? next.endDate ?? next.date : next.date),
    started,
  };
}
