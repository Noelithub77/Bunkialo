import { branches, courses, intakes, isTimetableBranch, lunchPeriods, schedules, term } from "@/data/timetable";
import type {
  BunkState,
  CourseAttendance,
  DayOfWeek,
  TimetablePreferences,
  TimetableSlot,
} from "@/types";

function fromRollNumber(username: string) {
  const match = /^(\d{4})([A-Z]{3})(\d+)$/.exec(username.trim().toUpperCase());
  if (!match) return null;
  const [, year, branch, suffix] = match;
  const intake = intakes.find((entry) => entry.year === Number(year));
  if (!intake || !isTimetableBranch(branch) || !schedules[intake.semester][branches[branch].programme]) return null;
  return { ...intake, branch, roll: Number(suffix) };
}

export const studentSemester = (username: string, preferences: TimetablePreferences = {}) =>
  preferences.semester ?? fromRollNumber(username)?.semester;

export function resolveTimetable(username: string, preferences: TimetablePreferences = {}) {
  const defaults = fromRollNumber(username);
  const semester = preferences.semester ?? defaults?.semester;
  const branch = preferences.branch ?? defaults?.branch;
  const source = preferences.source ?? (defaults ? "published" : "attendance");
  const available = semester && branch ? schedules[semester]?.[branches[branch].programme] : undefined;
  const batches = Object.keys(available ?? {}).map(Number);
  const automaticBatch = batches.length === 1
    ? batches[0]
    : defaults && batches.length === defaults.batchCount
      ? defaults.roll % defaults.batchCount + 1
      : undefined;
  const batch = preferences.batch && batches.includes(preferences.batch)
    ? preferences.batch
    : automaticBatch;
  const schedule = source === "published" && batch ? available?.[batch] : undefined;
  const selections = preferences.sections ?? {};
  const choices = (schedule?.choices ?? []).map((group) => ({
    ...group,
    selected: group.options.find((option) => option.section === selections[group.id]),
  }));
  const lunch = schedule && semester ? lunchPeriods[semester] : undefined;
  return { semester, branch, source, batches, batch, automaticBatch, schedule, choices, lunch };
}

export type ResolvedTimetable = ReturnType<typeof resolveTimetable>;

export function publishedSlots(
  timetable: ResolvedTimetable,
  attendance: Pick<CourseAttendance, "courseId" | "courseCode">[],
  { courses: configured, hiddenCourses }: Pick<BunkState, "courses" | "hiddenCourses">,
): TimetableSlot[] {
  if (!timetable.schedule) return [];
  const classes = [
    ...timetable.schedule.classes,
    ...timetable.choices.flatMap(({ selected }) => selected?.classes ?? []),
  ];
  // Sync appends the current term after retained courses with the same code.
  const byCode = new Map(attendance.map((course) => [
    course.courseCode?.replace(/\s/g, "").toUpperCase(), course,
  ]));
  const result: TimetableSlot[] = [];
  for (const [dayOfWeek, startTime, endTime, sessionType, code, faculty, room] of classes) {
    const match = byCode.get(code);
    // Old attendance for a repeated code must not hide a new published class.
    const courseId = match && hiddenCourses[match.courseId]?.reason !== "auto-semester"
      ? match.courseId
      : `${term.id}:${code}`;
    const config = configured.find((course) => course.courseId === courseId)?.config;
    if (hiddenCourses[courseId]) continue;
    result.push({
      id: `${term.id}:${code}:${dayOfWeek}:${startTime}`,
      courseId,
      courseName: config?.alias || courses[code],
      courseCode: code,
      faculty,
      room,
      dayOfWeek,
      startTime,
      endTime,
      sessionType,
    });
  }
  return result;
}

export interface PendingPeriod {
  id: string;
  group: ResolvedTimetable["choices"][number];
  startTime: string;
  endTime: string;
  courses: Map<string, { section: string; faculty: string }[]>;
}

// Keep alternatives on the day view only. They are not confirmed classes.
export function pendingPeriods({ choices }: ResolvedTimetable, day: DayOfWeek) {
  const periods = new Map<string, PendingPeriod>();
  for (const group of choices) {
    if (group.selected) continue;
    for (const { section, classes } of group.options) {
      for (const [weekday, startTime, endTime, , code, faculty] of classes) {
        if (weekday !== day) continue;
        const id = `${group.id}:${day}:${startTime}`;
        let period = periods.get(id);
        if (!period) {
          period = { id, group, startTime, endTime, courses: new Map() };
          periods.set(id, period);
        }
        const name = courses[code];
        const entries = period.courses.get(name) ?? [];
        entries.push({ section, faculty });
        period.courses.set(name, entries);
      }
    }
  }
  return [...periods.values()];
}
