import { courses } from "@/data/timetable/courses";
import { semester4 } from "@/data/timetable/semester-4";
import { semester6 } from "@/data/timetable/semester-6";
import { semester8 } from "@/data/timetable/semester-8";
import type {
  BunkState,
  CourseAttendance,
  DayOfWeek,
  PublishedSchedule,
  TimetableBranch,
  TimetablePreferences,
  TimetableSemester,
  TimetableSlot,
} from "@/types";

export const branches = {
  BCS: "Computer science",
  BCD: "AI and data science",
  BEC: "Electronics",
  BCY: "Cyber security",
} satisfies Record<TimetableBranch, string>;

const pages: Record<TimetableSemester, Record<"cs" | "cyber" | "ec", Record<number, PublishedSchedule>>> = {
  4: semester4,
  6: semester6,
  8: semester8,
};

function fromRollNumber(username: string): { semester: TimetableSemester; branch: TimetableBranch; roll: number } | null {
  const match = /^(202[345])([A-Z]{3})(\d+)$/.exec(username.trim().toUpperCase());
  if (!match) return null;
  const [, year, branch, suffix] = match;
  if (branch !== "BCS" && branch !== "BCD" && branch !== "BEC" && branch !== "BCY") return null;
  const semester: TimetableSemester = year === "2023" ? 8 : year === "2024" ? 6 : 4;
  return { semester, branch, roll: Number(suffix) };
}

export function resolveTimetable(username: string, preferences: TimetablePreferences = {}) {
  const defaults = fromRollNumber(username);
  const semester = preferences.semester ?? defaults?.semester;
  const branch = preferences.branch ?? defaults?.branch;
  const source = preferences.source ?? (defaults ? "published" : "attendance");
  const programme = branch === "BCY" ? "cyber" : branch === "BEC" ? "ec" : "cs";
  const available = semester && branch ? pages[semester]?.[programme] : undefined;
  const batches = Object.keys(available ?? {}).map(Number);
  const batchCount = defaults?.semester === 8 ? 3 : 4;
  const automaticBatch = batches.length === 1
    ? batches[0]
    : defaults && batches.length === batchCount
      ? defaults.roll % batchCount + 1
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
  return { semester, branch, source, batches, batch, automaticBatch, schedule, choices };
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
  const result: TimetableSlot[] = [];
  for (const [dayOfWeek, startTime, endTime, sessionType, code, faculty, room] of classes) {
    const match = attendance.find((course) =>
      course.courseCode?.replace(/\s/g, "").toUpperCase() === code,
    );
    // Old attendance for a repeated code must not hide a new published class.
    const courseId = match && hiddenCourses[match.courseId]?.reason !== "auto-semester"
      ? match.courseId
      : `even-2027:${code}`;
    const config = configured.find((course) => course.courseId === courseId)?.config;
    if (hiddenCourses[courseId] || config?.overrideLmsSlots) continue;
    result.push({
      id: `even-2027:${code}:${dayOfWeek}:${startTime}`,
      courseId,
      courseName: config?.alias || courses[code],
      courseCode: code,
      faculty,
      room,
      dayOfWeek,
      startTime,
      endTime,
      sessionType,
      isManual: false,
      isCustomCourse: false,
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
