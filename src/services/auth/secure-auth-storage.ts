import type { AttendanceCredentials } from "@/types";
import * as SecureStore from "expo-secure-store";
import type { StorageType } from "axios-jwt";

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

export const secureTokenStorage: StorageType = {
  get: (key) => SecureStore.getItemAsync(key),
  set: (key, value) => SecureStore.setItemAsync(key, value),
  remove: (key) => SecureStore.deleteItemAsync(key),
};

export const getAttendanceCredentials =
  async (): Promise<AttendanceCredentials | null> => {
    const saved = await SecureStore.getItemAsync(ATTENDANCE_CREDENTIALS_KEY);
    if (!saved) return null;

    try {
      return parseAttendanceCredentials(JSON.parse(saved));
    } catch {
      await SecureStore.deleteItemAsync(ATTENDANCE_CREDENTIALS_KEY);
      return null;
    }
  };

export const saveAttendanceCredentials = async (
  credentials: AttendanceCredentials,
): Promise<void> => {
  const valid = parseAttendanceCredentials(credentials);
  await SecureStore.setItemAsync(
    ATTENDANCE_CREDENTIALS_KEY,
    JSON.stringify(valid),
  );
};

export const clearAttendanceCredentials = (): Promise<void> =>
  SecureStore.deleteItemAsync(ATTENDANCE_CREDENTIALS_KEY);
