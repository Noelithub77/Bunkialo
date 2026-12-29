import type { Credentials } from "@/types";
import { forgetPush } from "@/utils/push-memory";
import { getBaseUrl } from "../baseurl";
import { keepEarlySync } from "../sync/early-sync";
import { offerWebCredential, preventAutomaticWebSignIn } from "./web-password-manager.web";

let username: string | null = null;
const CREDENTIALS_KEY = "bunkialo_lms_credentials_v1";
const LEGACY_USERNAME_KEY = "bunkialo_lms_username";

const parseCredentials = (value: unknown): Credentials => {
  if (typeof value !== "object" || value === null) {
    throw new Error("Invalid credentials");
  }
  const record = value as Record<string, unknown>;
  const parsedUsername =
    typeof record.username === "string" ? record.username.trim() : "";
  const parsedPassword =
    typeof record.password === "string" ? record.password : "";
  if (!parsedUsername || !parsedPassword) {
    throw new Error("Invalid credentials");
  }
  return { username: parsedUsername, password: parsedPassword };
};

export const saveCredentials = async (
  nextUsername: string,
  password: string,
): Promise<void> => {
  const credentials = parseCredentials({
    username: nextUsername,
    password,
  });
  username = credentials.username;
  localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(credentials));
  localStorage.removeItem(LEGACY_USERNAME_KEY);
  await offerWebCredential({
    identifier: credentials.username,
    name: "Bunkialo LMS",
    password: credentials.password,
  });
};

export const getCredentialsSync = (): Credentials | null => {
  if (typeof localStorage === "undefined") return null;
  const saved = localStorage.getItem(CREDENTIALS_KEY);
  if (!saved) return null;

  try {
    const credentials = parseCredentials(JSON.parse(saved));
    username = credentials.username;
    return credentials;
  } catch {
    localStorage.removeItem(CREDENTIALS_KEY);
    return null;
  }
};

export const getCredentials = async (): Promise<Credentials | null> =>
  getCredentialsSync();

export const clearCredentials = async (): Promise<void> => {
  username = null;
  localStorage.removeItem(CREDENTIALS_KEY);
  localStorage.removeItem(LEGACY_USERNAME_KEY);
  await preventAutomaticWebSignIn();
};

export const clearSession = (): void => undefined;

export const login = async (
  nextUsername: string,
  password: string,
): Promise<boolean> => {
  const response = await fetch("/api/auth/lms/login", {
    body: JSON.stringify({ password, username: nextUsername }),
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  if (response.status === 401) return false;
  if (!response.ok) throw new Error("The LMS is unavailable right now.");
  forgetPush();
  keepEarlySync(null);
  username = nextUsername;
  await saveCredentials(nextUsername, password);
  return true;
};

/** The server renews the LMS session by itself, so nothing has to be asked before a request. */
export const checkSession = async (): Promise<boolean> => getCredentialsSync() !== null;

export const tryAutoLogin = async (): Promise<boolean> => {
  if (!navigator.onLine) throw new Error("No network.");
  return checkSession();
};

/** Signs in again after the server answered that it could not. */
export const refreshAuthSession = async (): Promise<boolean> => {
  const credentials = await getCredentials();
  return credentials ? login(credentials.username, credentials.password) : false;
};

export const logout = async (clearSavedCredentials = true): Promise<void> => {
  await fetch("/api/auth/logout", {
    credentials: "same-origin",
    method: "POST",
  });
  forgetPush();
  keepEarlySync(null);
  if (clearSavedCredentials) await clearCredentials();
};

export const getAuthDebugInfo = (): {
  baseUrl: string;
  cookieCount: number;
  cookies: Record<string, string>;
  hasCredentials: boolean;
} => ({
  baseUrl: getBaseUrl(username),
  cookieCount: 0,
  cookies: {},
  hasCredentials: localStorage.getItem(CREDENTIALS_KEY) !== null,
});
