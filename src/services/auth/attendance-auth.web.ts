import type {
  AttendancePortalTokens,
  AuthLoginRequest,
  AuthLoginResult,
} from "@/types";
import {
  getAttendanceCredentials,
  saveAttendanceCredentials,
} from "./secure-auth-storage";
import { keepEarlySync } from "../sync/early-sync";

export const ATTENDANCE_PORTAL_URL = "https://attendance.iiitkottayam.ac.in";

interface WebAttendanceAuthResponse {
  authenticated?: boolean;
  intermediate?: string;
  needs2fa?: boolean;
  needsEmailOtp?: boolean;
}

const parseAuthResponse = (value: unknown): WebAttendanceAuthResponse | null => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  if (record.authenticated !== undefined && typeof record.authenticated !== "boolean") return null;
  if (record.intermediate !== undefined && typeof record.intermediate !== "string") return null;
  if (record.needs2fa !== undefined && typeof record.needs2fa !== "boolean") return null;
  if (record.needsEmailOtp !== undefined && typeof record.needsEmailOtp !== "boolean") return null;
  return {
    authenticated: record.authenticated,
    intermediate: record.intermediate,
    needs2fa: record.needs2fa,
    needsEmailOtp: record.needsEmailOtp,
  };
};
const AUTH_REQUEST_TIMEOUT_MS = 30_000;
let pendingCredentials: { email: string; password: string } | null = null;

const fetchAuthRequest = async (request: RequestInit): Promise<Response> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), AUTH_REQUEST_TIMEOUT_MS);
  try {
    return await fetch("/api/attendance/auth", { ...request, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
};

const failure = (status: number): Extract<AuthLoginResult, { status: "failure" }> => ({
  status: "failure",
  provider: "attendancePortal",
  reason: status === 401 || status === 403 ? "credentials" : "server",
  message:
    status === 401 || status === 403
      ? "The attendance email or password is incorrect."
      : "The attendance portal is unavailable right now.",
});

export const loginToAttendancePortal = async (
  request: Exclude<AuthLoginRequest, { provider: "lms" }>,
): Promise<AuthLoginResult> => {
  try {
    if (request.mode === "password") {
      pendingCredentials = {
        email: request.email.trim().toLowerCase(),
        password: request.password,
      };
    }
    const response = await fetchAuthRequest({
      body: JSON.stringify(request),
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    if (!response.ok) return failure(response.status);
    const answer: unknown = await response.json();
    const parsed = parseAuthResponse(answer);
    if (!parsed) {
      return {
        status: "failure",
        provider: "attendancePortal",
        reason: "invalidResponse",
        message: "The attendance portal returned an unexpected response.",
      };
    }
    if (parsed.needs2fa || parsed.needsEmailOtp) {
      if (!parsed.intermediate) {
        return {
          status: "failure",
          provider: "attendancePortal",
          reason: "invalidResponse",
          message: "The verification request was incomplete.",
        };
      }
      return {
        status: "challenge",
        provider: "attendancePortal",
        challenge: parsed.needsEmailOtp ? "emailOtp" : "totp",
        intermediate: parsed.intermediate,
      };
    }
    if (!parsed.authenticated) return failure(401);
    keepEarlySync((answer as { sync?: unknown }).sync);
    if (pendingCredentials) await saveAttendanceCredentials(pendingCredentials);
    pendingCredentials = null;
    return { status: "success", provider: "attendancePortal" };
  } catch {
    return {
      status: "failure",
      provider: "attendancePortal",
      reason: "network",
      message: "Could not reach the attendance portal.",
    };
  }
};

export const checkAttendanceSession = async (): Promise<boolean> => {
  try {
    const response = await fetch("/api/attendance/api/auth/me", {
      credentials: "same-origin",
    });
    if (response.ok) return true;
  } catch {
    // Try the saved credentials below when the Worker session is unavailable.
  }

  const credentials = await getAttendanceCredentials();
  if (!credentials) return false;
  const result = await loginToAttendancePortal({
    provider: "attendancePortal",
    mode: "password",
    email: credentials.email,
    password: credentials.password,
  });
  return result.status === "success";
};

export const refreshAttendanceTokens = async (): Promise<AttendancePortalTokens> => {
  throw new Error("Attendance tokens are managed by the web relay.");
};

export const logoutFromAttendancePortal = async (): Promise<void> => {
  pendingCredentials = null;
  // The shared web logout endpoint clears both upstream sessions atomically.
};
