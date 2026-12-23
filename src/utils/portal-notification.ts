import type {
  CourseAttendance,
  PortalNotification,
  PortalNotificationPresentation,
} from "../types";
import { extractCourseName } from "./course-name";
import { REQUIRED_PERCENT } from "./attendance-limits";
import type { NotificationLook } from "../types";


const dateLabel = (date: string): string => {
  const parsed = new Date(`${date}T12:00:00+05:30`);
  return Number.isFinite(parsed.getTime())
    ? new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        timeZone: "Asia/Kolkata",
      }).format(parsed)
    : "";
};

export const presentPortalNotification = (
  item: PortalNotification,
  courses: Pick<CourseAttendance, "courseCode" | "courseName">[] = [],
): PortalNotificationPresentation => {
  const attendance =
    /ATTENDANCE_(ABSENT|PRESENT|LATE|EXCUSED|CORRECTED|SHORTAGE)/i.exec(
      item.kind,
    );
  if (!attendance)
    return {
      title: item.title.trim(),
      body: /STUDENT_LEAVE_/i.test(item.kind) || item.body.trim() === item.title.trim() ? "" : item.body.trim(),
    };
  const subjectInBody = /attendance in (.+?) is \d/i.exec(item.body)?.[1] ??
    /(?:marked (?:absent|present|late|excused) in|attendance (?:in|for))\s+(.+?)(?:\s+on\s+\d{4}-\d{2}-\d{2}|[.!]?$)/i.exec(
      item.body,
    )?.[1];
  const code = /\b([A-Z]{2,}\s*\d{2,})\b/i
    .exec(item.title)?.[1]
    ?.replace(/\s/g, "")
    .toUpperCase();
  const matched = courses.find(
    (course) => course.courseCode.replace(/\s/g, "").toUpperCase() === code,
  );
  const subject = extractCourseName(subjectInBody ?? matched?.courseName ?? "");
  const labels: Record<string, string> = {
    ABSENT: "Marked absent",
    PRESENT: "Marked present",
    LATE: "Marked late",
    EXCUSED: "Marked excused",
    CORRECTED: "Attendance corrected",
    SHORTAGE: "Low attendance",
  };
  const label = labels[attendance[1].toUpperCase()];
  const date = /\b\d{4}-\d{2}-\d{2}\b/.exec(item.body)?.[0];
  const percentage = /\b\d+(?:\.\d+)?\s*%/.exec(item.body)?.[0];
  return {
    title: subject ? `${label}: ${subject}` : label,
    body: date ? dateLabel(date) : (percentage ?? ""),
  };
};

/** How many classes in a row bring attendance back, or null when that is unknown or already met. */
export const classesToRecover = (attended: number, total: number, required = REQUIRED_PERCENT): number | null => {
  const missing = required * total - 100 * attended;
  return total > 0 && missing > 0 ? Math.ceil(missing / (100 - required)) : null;
};

/** The phone's version of a portal notice: the same facts with the next step, a colour and a picture. */
export const pushPortalNotification = (
  item: PortalNotification,
  courses: Pick<CourseAttendance, "courseCode" | "courseName" | "attended" | "totalSessions">[] = [],
): PortalNotificationPresentation & NotificationLook => {
  const shown = presentPortalNotification(item, courses);
  const { color } = notificationAppearance(item.kind);
  const look: NotificationLook = { color, group: "attendance" };
  const percent = Number.parseFloat(/(\d+(?:\.\d+)?)\s*%/.exec(item.body)?.[1] ?? "");
  if (/SHORTAGE/i.test(item.kind) && Number.isFinite(percent)) {
    const subject = shown.title.split(": ")[1];
    const course = courses.find(({ courseName }) => extractCourseName(courseName) === subject);
    const required = Number.parseFloat(/required (\d+(?:\.\d+)?)\s*%/i.exec(item.body)?.[1] ?? "") || REQUIRED_PERCENT;
    const next = course ? classesToRecover(course.attended, course.totalSessions, required) : null;
    return {
      title: subject ? `${subject} is at ${Math.round(percent)}%` : shown.title,
      body: next ? `Attend the next ${next === 1 ? "class" : `${next} classes`} to get back to ${required}%` : `You need ${required}%`,
      ...look, picture: { color, percent },
    };
  }
  if (/ABSENT|REJECT/i.test(item.kind)) return { ...shown, ...look, picture: { color, glyph: "absent" } };
  if (/PRESENT|EXCUSED|CORRECT|LEAVE.*APPROVED/i.test(item.kind)) return { ...shown, ...look, picture: { color, glyph: "present" } };
  return { ...shown, ...look, picture: { color, glyph: "event" } };
};

export const notificationAppearance = (kind: string) => {
  if (/ABSENT|REJECT|CANCEL|CRITICAL/i.test(kind))
    return { icon: "person-remove-outline", color: "#E58E97" } as const;
  if (/SHORTAGE|LOW/i.test(kind))
    return { icon: "trending-down-outline", color: "#D7AB67" } as const;
  if (/LEAVE.*ADVISOR|PENDING|FORWARD/i.test(kind))
    return { icon: "time-outline", color: "#9DAFE2" } as const;
  if (/LEAVE.*APPROVED/i.test(kind))
    return { icon: "checkmark-circle-outline", color: "#8CC9AC" } as const;
  if (/PRESENT|EXCUSED|CORRECT/i.test(kind))
    return { icon: "shield-checkmark-outline", color: "#8CC9AC" } as const;
  if (/CALENDAR|REMINDER|DEADLINE/i.test(kind))
    return { icon: "calendar-outline", color: "#B5A1DB" } as const;
  if (/APP/i.test(kind))
    return { icon: "sparkles-outline", color: "#DCA4C3" } as const;
  return { icon: "notifications-outline", color: "#9DAFE2" } as const;
};

export const notificationIdentifier = (value: string): string => {
  let hash = 2166136261;
  for (const character of value)
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return `bunkialo-${(hash >>> 0).toString(16)}`;
};

// UUID-shaped stable IDs also work with older deployed web reminder APIs.
export const webNotificationIdentifier = (value: string): string => {
  const hex = [0, 1, 2, 3].map((seed) => notificationIdentifier(`${seed}:${value}`).slice(9).padStart(8, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`;
};
