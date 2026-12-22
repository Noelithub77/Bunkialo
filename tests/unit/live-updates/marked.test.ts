import { expect, test } from "vitest";
import type { AttendanceRecord, CourseAttendance, PortalNotification } from "@/types";
import { formatAttendanceSessionDate } from "@/utils/date-format";
import { markedPercent } from "@/utils/live-updates/marked";

const at = (time: string) => Date.parse(`2027-01-05T${time}:00+05:30`);
const record = (exactDate: string, status: AttendanceRecord["status"]): AttendanceRecord => ({
  sessionId: exactDate, termId: "t", date: `${formatAttendanceSessionDate(exactDate)} 11AM - 11:55AM`, exactDate, startTime: "11:00", endTime: "11:55",
  section: null, topic: null, description: "Class", status, sourceStatus: "PRESENT", points: "",
});
const course = (records: AttendanceRecord[]): CourseAttendance => ({
  courseId: "c", courseCode: "ICS 221", courseName: "Networks", termId: "t", attendanceCourseId: "", lmsCourseId: null,
  mappingSource: "code", attendanceModuleId: null, totalSessions: 0, attended: 0, present: 0, dlCredited: 0, dlOverflow: 0,
  percentage: 0, records, lastUpdated: 0,
});
const notice = (title: string, time: string, kind = "ATTENDANCE_PRESENT"): PortalNotification => ({
  id: time, title, body: "", kind, link: null, createdAt: new Date(at(time)).toISOString(), readAt: null,
});
const past = [record("2027-01-04", "Absent"), record("2027-01-02", "Present")];
const percent = (records: AttendanceRecord[], notices: PortalNotification[]) =>
  markedPercent({ course: course(records), bunks: [], notices, date: "2027-01-05", startTime: "11:00", now: at("11:20") });

test("a notice counts the class before its record arrives, and never twice", () => {
  const present = notice("ICS221 attendance", "11:10");
  expect(percent(past, [present])).toBe(67);
  expect(percent([record("2027-01-05", "Present"), ...past], [present])).toBe(67);
});

test("an earlier notice, another course or an absence does not turn the card green", () => {
  expect(percent(past, [notice("ICS221 attendance", "10:30")])).toBeUndefined();
  expect(percent(past, [notice("ICS222 attendance", "11:10")])).toBeUndefined();
  expect(percent(past, [notice("ICS221 attendance", "11:10", "ATTENDANCE_ABSENT")])).toBeUndefined();
  expect(percent([record("2027-01-05", "Absent"), ...past], [notice("ICS221 attendance", "11:10")])).toBeUndefined();
});
