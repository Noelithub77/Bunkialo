import type { BunkRecord, CourseAttendance, PortalNotification } from "@/types";
import { filterCompletedAttendanceRecords } from "@/utils/attendance-helpers";
import { summarizeAttendance } from "@/utils/attendance-summary";
import { minuteOf } from "@/utils/clock";

const CLASS_CODE = /\b([A-Z]{2,}\s*\d{2,})\b/i;
const plainCode = (code: string) => code.replace(/\s/g, "").toUpperCase();

/**
 * Attendance in a course once today's class is marked present, or nothing while it is not.
 * The portal's notice usually lands before the course's own records are read again.
 */
export function markedPercent({ course, bunks, notices, date, startTime, now }: {
  course: CourseAttendance;
  bunks: BunkRecord[];
  notices: PortalNotification[];
  date: string;
  startTime: string;
  now: number;
}): number | undefined {
  const startsAt = Date.parse(`${date}T${startTime.padStart(5, "0")}:00+05:30`);
  const isThis = (record: CourseAttendance["records"][number]) =>
    record.exactDate === date && minuteOf(record.startTime) === minuteOf(startTime);
  const record = course.records.find(isThis);
  if (now < startsAt || (record && record.status !== "Present" && record.status !== "Unknown")) return undefined;
  const noticed = notices.some(({ kind, title, createdAt }) => {
    const code = CLASS_CODE.exec(title)?.[1];
    const at = Date.parse(createdAt);
    return /ATTENDANCE_PRESENT/i.test(kind) && code !== undefined && plainCode(code) === plainCode(course.courseCode) &&
      at >= startsAt && at <= now;
  });
  if (record?.status !== "Present" && !noticed) return undefined;

  const others = filterCompletedAttendanceRecords(course.records, new Date(now)).filter((item) => !isThis(item));
  const { attended, totalSessions } = summarizeAttendance(others, bunks);
  return Math.round(((attended + 1) * 100) / (totalSessions + 1));
}
