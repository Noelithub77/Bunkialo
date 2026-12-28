import type { PortalAttendanceStatus } from "@/types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_STATUSES = new Set<PortalAttendanceStatus>([
  "PRESENT",
  "ABSENT",
  "LATE",
  "EXCUSED",
  "DUTY_LEAVE",
]);

type SafeParseResult<T> =
  | { success: true; data: T }
  | { success: false; error: Error };

export interface Parser<T> {
  parse: (value: unknown) => T;
  safeParse: (value: unknown) => SafeParseResult<T>;
}

export const makeParser = <T>(parse: (value: unknown) => T): Parser<T> => ({
  parse,
  safeParse(value) {
    try {
      return { success: true, data: parse(value) };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  },
});

export const expectRecord = (value: unknown, label: string): Record<string, unknown> => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`Expected object for ${label}`);
  }
  return value as Record<string, unknown>;
};

export const expectString = (value: unknown, label: string): string => {
  if (typeof value !== "string") {
    throw new Error(`Expected string for ${label}`);
  }
  return value;
};

const expectOptionalString = (
  value: unknown,
  label: string,
): string | undefined => {
  if (value === undefined) return undefined;
  return expectString(value, label);
};

const expectOptionalBoolean = (
  value: unknown,
  label: string,
): boolean | undefined => {
  if (value === undefined) return undefined;
  if (typeof value !== "boolean") {
    throw new Error(`Expected boolean for ${label}`);
  }
  return value;
};

export const expectNullableText = (value: unknown, label: string): string | null => {
  if (value === null || value === undefined) return null;
  return expectString(value, label);
};

const expectIdString = (value: unknown, label: string): string => {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  throw new Error(`Expected string or number for ${label}`);
};

export const expectNumeric = (value: unknown, label: string): number => {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new Error(`Expected finite number for ${label}`);
  }
  return num;
};

export interface ParsedPortalUser {
  id: string;
  email: string;
  name: string;
}

export const portalUserSchema: Parser<ParsedPortalUser> = makeParser((value) => {
  const obj = expectRecord(value, "portalUser");
  const email = expectString(obj.email, "portalUser.email");
  if (!EMAIL_RE.test(email)) {
    throw new Error("Invalid email in portalUser");
  }
  return {
    id: expectIdString(obj.id, "portalUser.id"),
    email,
    name: expectNullableText(obj.name, "portalUser.name") ?? "Student",
  };
});

export interface ParsedPortalLogin {
  access?: string;
  refresh?: string;
  accessToken?: string;
  refreshToken?: string;
  needs2fa?: boolean;
  needsEmailOtp?: boolean;
  intermediate?: string;
  user?: ParsedPortalUser;
}

export const portalLoginSchema: Parser<ParsedPortalLogin> = makeParser((value) => {
  const obj = expectRecord(value, "portalLogin");
  return {
    access: expectOptionalString(obj.access, "portalLogin.access"),
    refresh: expectOptionalString(obj.refresh, "portalLogin.refresh"),
    accessToken: expectOptionalString(obj.accessToken, "portalLogin.accessToken"),
    refreshToken: expectOptionalString(
      obj.refreshToken,
      "portalLogin.refreshToken",
    ),
    needs2fa: expectOptionalBoolean(obj.needs2fa, "portalLogin.needs2fa"),
    needsEmailOtp: expectOptionalBoolean(
      obj.needsEmailOtp,
      "portalLogin.needsEmailOtp",
    ),
    intermediate: expectOptionalString(
      obj.intermediate,
      "portalLogin.intermediate",
    ),
    user:
      obj.user === undefined ? undefined : portalUserSchema.parse(obj.user),
  };
});

export interface ParsedPortalRefresh {
  access?: string;
  refresh?: string;
  accessToken?: string;
  refreshToken?: string;
}

export const portalRefreshSchema: Parser<ParsedPortalRefresh> = makeParser((value) => {
  const obj = expectRecord(value, "portalRefresh");
  return {
    access: expectOptionalString(obj.access, "portalRefresh.access"),
    refresh: expectOptionalString(obj.refresh, "portalRefresh.refresh"),
    accessToken: expectOptionalString(
      obj.accessToken,
      "portalRefresh.accessToken",
    ),
    refreshToken: expectOptionalString(
      obj.refreshToken,
      "portalRefresh.refreshToken",
    ),
  };
});

export interface ParsedPortalTerm {
  id: string;
  name: string;
  isCurrent: boolean;
  startDate: string | null;
  endDate: string | null;
}

export const portalTermSchema: Parser<ParsedPortalTerm> = makeParser((value) => {
  const obj = expectRecord(value, "portalTerm");
  const isCurrent = expectOptionalBoolean(
    obj.isCurrent,
    "portalTerm.isCurrent",
  );
  const status = expectOptionalString(obj.status, "portalTerm.status");
  return {
    id: expectIdString(obj.id, "portalTerm.id"),
    name: expectString(obj.name, "portalTerm.name"),
    isCurrent: isCurrent ?? status === "ACTIVE",
    startDate: expectNullableText(obj.startDate, "portalTerm.startDate"),
    endDate: expectNullableText(obj.endDate, "portalTerm.endDate"),
  };
});

export const portalTermsSchema: Parser<ParsedPortalTerm[]> = makeParser((value) => {
  let raw: unknown = value;
  if (!Array.isArray(raw) && typeof raw === "object" && raw !== null) {
    if ("items" in raw) raw = (raw as { items: unknown }).items;
    else if ("terms" in raw) raw = (raw as { terms: unknown }).terms;
  }
  if (!Array.isArray(raw)) {
    throw new Error("Expected array for portalTerms");
  }
  return raw.map((item) => portalTermSchema.parse(item));
});

export interface ParsedPortalCourseSummary {
  courseId: string;
  code: string;
  name: string;
  total: number;
  present: number;
  dlCredited: number;
  dlOverflow: number;
  percentage: number;
  termId: string;
}

export const portalCourseSummarySchema: Parser<ParsedPortalCourseSummary> = makeParser((value) => {
  const obj = expectRecord(value, "portalCourseSummary");
  const code =
    expectOptionalString(obj.code, "portalCourseSummary.code") ??
    expectOptionalString(obj.courseCode, "portalCourseSummary.courseCode");
  const name =
    expectOptionalString(obj.name, "portalCourseSummary.name") ??
    expectOptionalString(obj.courseName, "portalCourseSummary.courseName");
  if (!code || !name) {
    throw new Error("Attendance course code and name are required.");
  }
  return {
    courseId: expectString(obj.courseId, "portalCourseSummary.courseId"),
    code,
    name,
    total: expectNumeric(obj.total, "portalCourseSummary.total"),
    present: expectNumeric(obj.present, "portalCourseSummary.present"),
    dlCredited:
      obj.dlCredited === undefined
        ? 0
        : expectNumeric(obj.dlCredited, "portalCourseSummary.dlCredited"),
    dlOverflow:
      obj.dlOverflow === undefined
        ? 0
        : expectNumeric(obj.dlOverflow, "portalCourseSummary.dlOverflow"),
    percentage: expectNumeric(
      obj.percentage,
      "portalCourseSummary.percentage",
    ),
    termId:
      obj.termId === undefined
        ? "current"
        : expectIdString(obj.termId, "portalCourseSummary.termId"),
  };
});

export const portalAttendanceSchema: Parser<{
  courses: ParsedPortalCourseSummary[];
}> = makeParser((value) => {
  const obj = expectRecord(value, "portalAttendance");
  const list =
    obj.byCourse !== undefined
      ? obj.byCourse
      : obj.courses !== undefined
        ? obj.courses
        : [];
  if (!Array.isArray(list)) {
    throw new Error("Expected courses array in portalAttendance");
  }
  return {
    courses: list.map((item) => portalCourseSummarySchema.parse(item)),
  };
});

export const portalStatusSchema: Parser<PortalAttendanceStatus> = makeParser((value) => {
  const status = expectString(value, "portalStatus") as PortalAttendanceStatus;
  if (!VALID_STATUSES.has(status)) {
    throw new Error(`Invalid attendance status: ${status}`);
  }
  return status;
});

export interface ParsedPortalSession {
  sessionId: string;
  date: string;
  startTime: string;
  endTime: string;
  topic: string | null;
  section: string | null;
  status: PortalAttendanceStatus;
}

export const portalSessionSchema: Parser<ParsedPortalSession> = makeParser((value) => {
  const obj = expectRecord(value, "portalSession");
  return {
    sessionId: expectIdString(obj.sessionId, "portalSession.sessionId"),
    date: expectString(obj.date, "portalSession.date"),
    startTime: expectString(obj.startTime, "portalSession.startTime"),
    endTime: expectString(obj.endTime, "portalSession.endTime"),
    topic: expectNullableText(obj.topic, "portalSession.topic"),
    section: expectNullableText(obj.section, "portalSession.section"),
    status: portalStatusSchema.parse(obj.status),
  };
});

export const portalCourseSessionsSchema: Parser<{
  courseId: string;
  faculty: string[];
  sessions: ParsedPortalSession[];
}> = makeParser((value) => {
  const obj = expectRecord(value, "portalCourseSessions");
  let courseId = expectOptionalString(
    obj.courseId,
    "portalCourseSessions.courseId",
  );
  if (courseId === undefined && obj.course !== undefined) {
    const courseObj = expectRecord(obj.course, "portalCourseSessions.course");
    courseId = expectString(courseObj.id, "portalCourseSessions.course.id");
  }
  if (!Array.isArray(obj.sessions)) {
    throw new Error("Expected sessions array in portalCourseSessions");
  }
  return {
    courseId: courseId ?? "",
    faculty: Array.isArray(obj.faculty)
      ? obj.faculty.map((item) => expectString(expectRecord(item, "portalFaculty").name, "portalFaculty.name").trim())
      : [],
    sessions: obj.sessions.map((item) => portalSessionSchema.parse(item)),
  };
});

export interface ParsedPortalNotification {
  id: string;
  title: string;
  body: string;
  kind: string;
  link: string | null;
  createdAt: string;
  readAt: string | null;
}

export const portalNotificationSchema: Parser<ParsedPortalNotification> = makeParser((value) => {
  const obj = expectRecord(value, "portalNotification");
  return {
    id: expectIdString(obj.id, "portalNotification.id"),
    title: expectString(obj.title, "portalNotification.title"),
    body: expectString(obj.body, "portalNotification.body"),
    kind:
      obj.kind === undefined
        ? "attendance"
        : expectString(obj.kind, "portalNotification.kind"),
    link: expectNullableText(obj.link, "portalNotification.link"),
    createdAt: expectString(obj.createdAt, "portalNotification.createdAt"),
    readAt: expectNullableText(obj.readAt, "portalNotification.readAt"),
  };
});

export const portalNotificationsSchema: Parser<{
  unreadCount: number;
  items: ParsedPortalNotification[];
}> = makeParser((value) => {
  const obj = expectRecord(value, "portalNotifications");
  if (!Array.isArray(obj.items)) {
    throw new Error("Expected items array in portalNotifications");
  }
  return {
    unreadCount:
      obj.unreadCount === undefined
        ? 0
        : expectNumeric(obj.unreadCount, "portalNotifications.unreadCount"),
    items: obj.items.map((item) => portalNotificationSchema.parse(item)),
  };
});
