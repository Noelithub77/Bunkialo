import { parseDashboardPayload } from "@/services/dashboard";
import { syncDashboardNotifications } from "@/services/dashboard-notifications";
import {
  syncAttendanceFromPayload,
  type AttendanceSyncPayload,
} from "@/services/attendance/attendance-sync";
import { syncPortalNotificationsFromPage } from "@/services/attendance/portal-notification-sync";
import { portalNotificationsSchema } from "@/services/attendance/attendance-schemas";
import { checkAttendanceSession } from "@/services/auth/attendance-auth";
import { getAttendanceCredentials } from "@/services/auth/secure-auth-storage";
import { refreshAuthSession } from "@/services/auth/lms-auth";
import { parseCoursesPayload } from "@/services/lms-courses";
import { useAuthStore } from "@/stores/auth-store";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useDashboardStore } from "@/stores/dashboard-store";
import { useAcademicCalendarFeedStore } from "@/stores/academic-calendar-feed-store";
import { useSettingsStore } from "@/stores/settings-store";
import type { CourseAttendance, PortalNotificationPage } from "@/types";
import { getErrorMessage } from "@/utils/error-details";

interface FullSyncPayload {
  attendanceError?: string;
  attendance: {
    notifications: unknown;
    sessions: Record<string, unknown>;
    summary: unknown;
    terms: unknown;
  } | null;
  lms: {
    courses: unknown;
    timeline: unknown;
  } | null;
}

const isFullSyncPayload = (value: unknown): value is FullSyncPayload => {
  if (typeof value !== "object" || value === null) return false;
  const payload = value as Record<string, unknown>;
  return "lms" in payload && "attendance" in payload;
};

const postSync = () => fetch("/api/sync", {
  credentials: "same-origin",
  headers: { Accept: "application/json" },
  method: "POST",
});

const requestFullSync = async (): Promise<FullSyncPayload> => {
  let response = await postSync();
  if (response.status === 401) {
    if (!(await refreshAuthSession())) {
      useAuthStore.setState({ isLoggedIn: false, username: null });
      throw new Error("Sign in again.");
    }
    await checkAttendanceSession();
    response = await postSync();
  }
  let payload: unknown = await response.json().catch(() => null);
  // The server lost the attendance login, for example after a new LMS sign-in.
  if (response.ok && isFullSyncPayload(payload) && !payload.attendance && !payload.attendanceError &&
    await getAttendanceCredentials() && await checkAttendanceSession()) {
    response = await postSync();
    payload = await response.json().catch(() => null);
  }
  if (!response.ok) {
    const message =
      typeof payload === "object" && payload !== null && "error" in payload &&
      typeof payload.error === "string"
        ? payload.error
        : `Full sync failed (HTTP ${response.status}).`;
    throw new Error(message);
  }
  if (!isFullSyncPayload(payload)) throw new Error("Invalid full sync response");
  return payload;
};

const fulfilled = (): PromiseSettledResult<unknown> => ({
  status: "fulfilled",
  value: undefined,
});

const rejected = (reason: unknown): PromiseSettledResult<unknown> => ({
  reason,
  status: "rejected",
});

export interface AppSyncResult {
  attendance: PromiseSettledResult<unknown>;
  lms: PromiseSettledResult<unknown>;
  notifications: PromiseSettledResult<unknown>;
}

type SyncOptions = { silent?: boolean; source?: "foreground" | "background" };

let running: Promise<AppSyncResult> | null = null;

/** Everything in one request. Screens that ask at the same time share it. */
export const syncAppData = (options?: SyncOptions): Promise<AppSyncResult> => {
  if (!options?.silent) {
    useDashboardStore.setState({ error: null, isLoading: true });
    useAttendanceStore.setState({ error: null, isLoading: true });
  }
  running ??= runSync(options).finally(() => {
    running = null;
    useDashboardStore.setState({ isLoading: false });
    useAttendanceStore.setState({ isLoading: false });
  });
  return running;
};

const runSync = async (options?: SyncOptions): Promise<AppSyncResult> => {
  const source = options?.source ?? "foreground";
  try {
    const payload = await requestFullSync();
    if (!payload.lms) throw new Error("Could not restore LMS session");

    const { overdue, upcoming } = parseDashboardPayload(payload.lms.timeline);
    const settings = useSettingsStore.getState();
    const academicEvents = useAcademicCalendarFeedStore.getState().googleEvents;
    await syncDashboardNotifications({
      academicEvents,
      notificationsEnabled: settings.notificationsEnabled,
      reminderMinutes: settings.reminders,
      source,
      upcomingEvents: upcoming,
    });
    useDashboardStore.setState({
      error: null,
      events: [...overdue, ...upcoming],
      lastSyncTime: Date.now(),
      overdueEvents: overdue,
      upcomingEvents: upcoming,
    });
    useDashboardStore.getState().addLog(
      `Synced ${upcoming.length} upcoming, ${overdue.length} overdue (${source})`,
      "success",
    );

    if (payload.attendance) {
      const attendancePayload: AttendanceSyncPayload = {
        attendance: payload.attendance.summary,
        lmsCourses: parseCoursesPayload(payload.lms.courses),
        sessions: payload.attendance.sessions,
        terms: payload.attendance.terms,
      };
      const previousCourses = useAttendanceStore.getState().courses;
      const result = syncAttendanceFromPayload(previousCourses, attendancePayload);
      const courses: CourseAttendance[] = result.complete;
      for (const warning of result.warnings) {
        useDashboardStore.getState().addLog(warning, "error");
      }
      useAttendanceStore.setState({
        courses,
        error: null,
        lastSyncTime: Date.now(),
      });
      useDashboardStore
        .getState()
        .addLog(`Attendance sync complete (${courses.length} courses)`, "success");

      if (payload.attendance.notifications !== null) {
        const page: PortalNotificationPage = portalNotificationsSchema.parse(
          payload.attendance.notifications,
        );
        await syncPortalNotificationsFromPage(page);
      }
      return {
        attendance: fulfilled(),
        lms: fulfilled(),
        notifications: fulfilled(),
      };
    }

    if (payload.attendanceError) {
      useAttendanceStore.setState({ error: payload.attendanceError });
      useDashboardStore.getState().addLog(`Attendance sync failed: ${payload.attendanceError}`, "error");
      const failure = rejected(new Error(payload.attendanceError));
      return { attendance: failure, lms: fulfilled(), notifications: failure };
    }
    return {
      attendance: fulfilled(),
      lms: fulfilled(),
      notifications: fulfilled(),
    };
  } catch (error) {
    const message = getErrorMessage(error, "Full sync failed");
    const failure = rejected(error);
    useDashboardStore.setState({
      error: message,
    });
    useDashboardStore.getState().addLog(`Full sync failed: ${message}`, "error");
    if (message.toLowerCase().includes("attendance")) {
      useAttendanceStore.setState({ error: message });
    }
    return { attendance: failure, lms: failure, notifications: failure };
  }
};
