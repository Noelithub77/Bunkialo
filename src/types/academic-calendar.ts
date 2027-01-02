/**
 * Academic calendar types
 */

export type AcademicTermId = "even-2025-26" | "odd-2026-27" | "even-2026-27";

export type AcademicEventCategory =
  | "academic"
  | "exam"
  | "holiday"
  | "committee"
  | "project"
  | "sports"
  | "festival"
  | "admin"
  | "result"
  | "club";

export type AcademicEventSource = "institutional" | "google-calendar";

export interface AcademicTermInfo {
  id: AcademicTermId;
  title: string;
  shortTitle: string;
  semesterLabel: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  /** First and last teaching days. */
  classes?: { startsOn: string; endsOn: string };
  /** Teaching days of semesters that differ from `classes`. */
  semesterClasses?: Readonly<Partial<Record<number, { startsOn: string; endsOn: string }>>>;
}

export interface AcademicEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  category: AcademicEventCategory;
  termId: AcademicTermId;
  /** The semesters it is for. Left out when it is for everyone. */
  semesters?: readonly number[];
  note?: string;
  isTentative?: boolean;
  origin?: AcademicEventSource;
  startAt?: string;
  deadlineAt?: string;
  reminderMinutes?: number[];
  endAt?: string;
  allDay?: boolean;
  location?: string;
  calendarUrl?: string;
  visibility?: "public" | "private" | "confidential";
}

export interface AcademicEventOverride
  extends Partial<Omit<AcademicEvent, "id">> {
  hidden?: boolean;
}
