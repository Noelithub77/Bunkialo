import type { AttendanceCredentials, Credentials, DesktopPairingCode } from "@/types";

export const DESKTOP_PAIRING_ROUTE = "/pair/desktop" as const;

function isDesktopPairingObject(value: unknown): value is DesktopPairingCode {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  return entries.length === 2 && entries.every(([username, password]) =>
    username.trim().length > 0 && typeof password === "string" && password.length > 0,
  );
}

export const isDesktopPairingCode = (value: string): boolean => {
  try {
    return isDesktopPairingObject(JSON.parse(value));
  } catch {
    return false;
  }
};

export function desktopPairingText(
  account: string | null,
  lms: Credentials | null,
  attendance: AttendanceCredentials | null,
): string | null {
  if (!account || !lms || !attendance || lms.username.trim().toLowerCase() !== account.trim().toLowerCase()) {
    return null;
  }
  // The desktop plugin expects the learning portal first and attendance second.
  const pair = { [lms.username]: lms.password, [attendance.email]: attendance.password };
  if (!isDesktopPairingObject(pair) || Object.keys(pair)[0] !== lms.username) return null;
  return JSON.stringify(pair);
}
