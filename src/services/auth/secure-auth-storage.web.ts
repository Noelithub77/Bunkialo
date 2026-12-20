import type { AttendanceCredentials } from "@/types";
import type { StorageType } from "axios-jwt";
import { offerWebCredential } from "./web-password-manager.web";

const ATTENDANCE_CREDENTIALS_KEY = "attendance_portal_credentials_v1";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const parseAttendanceCredentials = (value: unknown): AttendanceCredentials => {
  if (typeof value !== "object" || value === null) {
    throw new Error("Invalid attendance credentials");
  }
  const record = value as Record<string, unknown>;
  const email = typeof record.email === "string" ? record.email : "";
  const password = typeof record.password === "string" ? record.password : "";
  if (!EMAIL_PATTERN.test(email) || password.length === 0) {
    throw new Error("Invalid attendance credentials");
  }
  return { email, password };
};

// Attendance tokens are held by the Worker session and never exposed to web storage.
export const secureTokenStorage: StorageType = {
  get: async () => null,
  remove: async () => undefined,
  set: async () => undefined,
};

export const getAttendanceCredentials = async (): Promise<AttendanceCredentials | null> => {
  const saved = localStorage.getItem(ATTENDANCE_CREDENTIALS_KEY);
  if (!saved) return null;

  try {
    return parseAttendanceCredentials(JSON.parse(saved));
  } catch {
    localStorage.removeItem(ATTENDANCE_CREDENTIALS_KEY);
    return null;
  }
};

export const saveAttendanceCredentials = async (
  credentials: AttendanceCredentials,
): Promise<void> => {
  const valid = parseAttendanceCredentials(credentials);
  localStorage.setItem(ATTENDANCE_CREDENTIALS_KEY, JSON.stringify(valid));
  await offerWebCredential({
    identifier: valid.email,
    name: "Bunkialo attendance portal",
    password: valid.password,
  });
};

export const clearAttendanceCredentials = async (): Promise<void> => {
  localStorage.removeItem(ATTENDANCE_CREDENTIALS_KEY);
};
