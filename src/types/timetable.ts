/**
 * Timetable types
 */

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type SessionType = "regular" | "lab" | "tutorial";

export interface TimetableSlot {
  room?: string;
  faculty?: string;
  courseCode?: string;
  id: string;
  courseId: string;
  courseName: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  sessionType: SessionType;
  isManual: boolean;
  isCustomCourse: boolean;
}

export interface ManualSlot {
  id: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  sessionType: SessionType;
}

export interface SlotOccurrenceStats {
  occurrenceCount: number;
  dayActiveWeekCount: number;
  totalWeekSpanCount: number;
  dayObservationCount: number;
  score: number;
}

export interface TimeOverlapSlotConflict {
  type: "time-overlap";
  conflictId: string;
  preferredSlot: TimetableSlot;
  alternativeSlot: TimetableSlot;
  preferredStats?: SlotOccurrenceStats;
  alternativeStats?: SlotOccurrenceStats;
  resolvedChoice: "preferred" | "alternative" | null;
}

export interface OutlierSlotConflict {
  type: "outlier-review";
  conflictId: string;
  slot: TimetableSlot;
  stats: SlotOccurrenceStats;
  resolvedChoice: "keep" | "ignore" | null;
}

export type SlotConflict = TimeOverlapSlotConflict | OutlierSlotConflict;

export interface TimeOverlapResolutions {
  [conflictId: string]: string;
}

export interface OutlierResolutions {
  [conflictId: string]: "keep" | "ignore";
}

export interface TimetableState {
  slots: TimetableSlot[];
  conflicts: SlotConflict[];
  timeOverlapResolutions: TimeOverlapResolutions;
  outlierResolutions: OutlierResolutions;
  lastGeneratedAt: number | null;
  isLoading: boolean;
}

export type TimetableSemester = 4 | 6 | 8;
export type TimetableBranch = "BCS" | "BCD" | "BEC" | "BCY";

export type PublishedClass = [
  day: DayOfWeek,
  start: string,
  end: string,
  type: SessionType,
  code: keyof typeof import("@/data/timetable/courses").courses,
  faculty: string,
  room: string,
];

export interface ScheduleChoice {
  id: string;
  title: string;
  options: { section: string; classes: PublishedClass[] }[];
}

export interface PublishedSchedule {
  classes: PublishedClass[];
  choices: ScheduleChoice[];
}

export interface TimetablePreferences {
  source?: "published" | "attendance";
  semester?: TimetableSemester;
  branch?: TimetableBranch;
  batch?: number;
  sections?: Record<string, string>;
}
