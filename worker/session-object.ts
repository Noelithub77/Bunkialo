import { fetchInTime } from "./fetch-in-time";
import { DurableObject } from "cloudflare:workers";
import type { PushSubscription } from "@pushforge/builder";
import type { StoredCookie } from "./lms/cookie-jar";
import { fetchLmsWithCookies } from "./lms/fetch-with-cookies";
import type { WorkerBindings } from "./bindings";
import {
  extractLoginToken,
  getLmsOrigin,
  isAllowedLmsPath,
  isLmsLoginPage,
  isLmsLoginSuccessful,
} from "./lms/login-check";
import { sendReminderPush } from "./push/send-push";
import { isSealed, loadLoginKey, seal, unseal } from "./security/secret-box";
import type { ReminderChanges } from "./security/validation";
import type {
  DesktopCredentials,
  DesktopPairingCode,
  DesktopSyncResult,
} from "../shared/desktop";
import { buildDesktopSnapshot } from "./desktop/timetable";
import {
  portalAttendanceSchema, portalCourseSessionsSchema, portalTermsSchema,
} from "../src/services/attendance/attendance-schemas";
import { leavePageSchema } from "../src/services/attendance/leave-schemas";
import type { AcademicTermInfo } from "../src/types/academic-calendar";
import type { RewindSource } from "../src/utils/rewind";
import { readRewindSource } from "../src/utils/rewind-source";

export type LmsSession = {
  cookies: StoredCookie[];
  origin: string;
  password: string;
  username: string;
};

type LmsRequest = {
  body: ArrayBuffer | null;
  contentType: string | null;
  method: string;
  path: string;
};

export type AssistantLogin = {
  attendance: { email: string; password: string } | null;
  lms: LmsSession;
};

type AttendanceTokens = {
  accessToken: string;
  refreshToken: string;
};

type DesktopAuthResult =
  | { ok: true }
  | { ok: false; message: string };

type ReminderRow = {
  body: string;
  due_at: number;
  id: string;
  sent_at: number | null;
  title: string;
  url: string;
};

export interface FullSyncPayload {
  /** Why attendance is missing although the LMS answered. */
  attendanceError?: string;
  attendance: {
    leaves?: unknown;
    notifications: unknown;
    sessions: Record<string, unknown>;
    summary: unknown;
    terms: unknown;
  } | null;
  /** The club calendar as text, when the browser's copy is old. */
  clubEvents?: string;
  lms: {
    courses: unknown;
    timeline: unknown;
  } | null;
  /** Reminders still waiting here, so the browser never asks for them separately. */
  reminderIds?: string[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** As long as a browser keeps a cookie, so a student signs in once. */
export const SESSION_TTL_DAYS = 400;
const SESSION_TTL_MS = SESSION_TTL_DAYS * DAY_MS;
/** Values that open a student's accounts. They are locked before they are written. */
const SECRETS = ["attendance", "attendance-credentials", "lms", "login"];
const SIGN_IN_PAUSE_MS = 5 * 60 * 1000;
const MAX_RESPONSE_BYTES = 12 * 1024 * 1024;
const ATTENDANCE_PATHS = [
  /^\/api\/auth\/(login(?:\/(?:email-otp|backup-code|totp))?|logout|me|refresh)$/,
  /^\/api\/notifications(?:\/read-all|\/[^/]+\/read)?$/,
  /^\/api\/students\/me\/(?:attendance|contacts)$/,
  /^\/api\/students\/me\/leaves(?:\/[^/]+\/withdraw)?$/,
  /^\/api\/students\/me\/courses\/[^/]+\/sessions$/,
  /^\/api\/terms$/,
];

const responseHeaders = (upstream: Response): Headers => {
  const headers = new Headers();
  for (const name of [
    "content-disposition",
    "content-length",
    "content-type",
    "last-modified",
  ]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("Cache-Control", "no-store");
  return headers;
};

const limitedResponse = (upstream: Response): Response => {
  const size = Number(upstream.headers.get("content-length") ?? "0");
  if (size > MAX_RESPONSE_BYTES) {
    return Response.json({ error: "Upstream response is too large." }, { status: 413 });
  }
  return new Response(upstream.body, {
    headers: responseHeaders(upstream),
    status: upstream.status,
    statusText: upstream.statusText,
  });
};

const tokenValues = (value: unknown): AttendanceTokens | null => {
  if (typeof value !== "object" || value === null) return null;
  const data = value as Record<string, unknown>;
  const accessToken = data.access ?? data.accessToken;
  const refreshToken = data.refresh ?? data.refreshToken;
  return typeof accessToken === "string" && typeof refreshToken === "string"
    ? { accessToken, refreshToken }
    : null;
};

const readJsonIfPossible = async (response: Response): Promise<unknown> => {
  const contentType = response.headers.get("content-type") ?? "";
  return contentType.includes("application/json") ? response.clone().json() : null;
};

export class UserSession extends DurableObject<WorkerBindings> {
  private key: Uint8Array | null = null;
  private renewal: Promise<AttendanceTokens | null> | null = null;
  private signingIn: Promise<boolean> | null = null;
  protected signIns = 0;

  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS session_values (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS reminders (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          body TEXT NOT NULL,
          due_at INTEGER NOT NULL,
          url TEXT NOT NULL,
          sent_at INTEGER
        );
        CREATE INDEX IF NOT EXISTS reminders_due_at
          ON reminders(due_at, sent_at);
      `);
      this.key = await loadLoginKey(env.LOGIN_KEY);
      this.sealOldValues();
    });
  }

  /** Locks what was saved before logins were locked. */
  private sealOldValues(): void {
    for (const name of SECRETS) {
      const [row] = this.ctx.storage.sql.exec<{ value: string }>("SELECT value FROM session_values WHERE key = ?", name).toArray();
      if (row && !isSealed(row.value)) this.setValue(name, JSON.parse(row.value));
    }
  }

  private loginKey(): Uint8Array {
    if (!this.key) throw new Error("The login key is not loaded.");
    return this.key;
  }

  protected setValue(key: string, value: unknown): void {
    const text = JSON.stringify(value);
    this.ctx.storage.sql.exec(
      `INSERT INTO session_values (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      key,
      SECRETS.includes(key) ? seal(this.loginKey(), `${this.ctx.id}:${key}`, text) : text,
      Date.now(),
    );
  }

  protected getValue<T>(key: string): T | null {
    const row = this.ctx.storage.sql
      .exec<{ value: string }>("SELECT value FROM session_values WHERE key = ?", key)
      .toArray()[0];
    if (!row) return null;
    if (isSealed(row.value)) {
      try {
        return JSON.parse(unseal(this.loginKey(), `${this.ctx.id}:${key}`, row.value)) as T;
      } catch {
        // Kept, because the right key would still open it.
        console.error(JSON.stringify({ key, message: "A saved login could not be opened" }));
        return null;
      }
    }
    try {
      return JSON.parse(row.value) as T;
    } catch {
      this.ctx.storage.sql.exec("DELETE FROM session_values WHERE key = ?", key);
      return null;
    }
  }

  protected deleteValues(...keys: string[]): void {
    for (const key of keys) {
      this.ctx.storage.sql.exec("DELETE FROM session_values WHERE key = ?", key);
    }
  }

  /** Every request extends the time, but writing that down once a day is enough. */
  protected async keepAlive(): Promise<void> {
    if ((this.getValue<number>("expires-at") ?? 0) > Date.now() + SESSION_TTL_MS - DAY_MS) return;
    this.setValue("expires-at", Date.now() + SESSION_TTL_MS);
    await this.scheduleNextAlarm();
  }

  async loginLms(username: string, password: string): Promise<boolean> {
    const origin = getLmsOrigin(username);
    const loginPageResult = await fetchLmsWithCookies({
      headers: { Accept: "text/html,application/xhtml+xml" },
      isAllowedPath: isAllowedLmsPath,
      origin,
      path: "/login/index.php",
    });
    const loginHtml = await loginPageResult.response.text();
    const token = extractLoginToken(loginHtml);

    const body = new URLSearchParams({ anchor: "", password, username });
    if (token) body.set("logintoken", token);
    const loginResult = await fetchLmsWithCookies({
      body: body.toString(),
      cookies: loginPageResult.cookies,
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      isAllowedPath: isAllowedLmsPath,
      method: "POST",
      origin,
      path: "/login/index.php",
    });
    const html = await loginResult.response.text();
    const success = isLmsLoginSuccessful(html);
    if (success) {
      this.setValue("lms", {
        cookies: loginResult.cookies,
        origin,
        password,
        username,
      } satisfies LmsSession);
      await this.keepAlive();
    } else {
      console.warn(JSON.stringify({
        finalPath: loginResult.url.pathname,
        message: "LMS login validation failed",
        redirectCount: loginResult.redirectCount,
        status: loginResult.response.status,
      }));
    }
    return success;
  }

  protected lmsLogin(): { password: string; username: string } | null {
    return this.getValue<LmsSession>("lms");
  }

  /** Signs in once for every request that found the session ended. */
  protected signIn(): Promise<boolean> {
    this.signingIn ??= (async () => {
      const login = this.lmsLogin();
      // Trying a refused password again and again could lock the student's account.
      if (!login || this.isPaused("lms-refused")) return false;
      const accepted = await this.loginLms(login.username, login.password);
      if (accepted) this.signIns += 1;
      else this.pause("lms-refused");
      return accepted;
    })().finally(() => { this.signingIn = null; });
    return this.signingIn;
  }

  async checkLms(): Promise<boolean> {
    const session = this.getValue<LmsSession>("lms");
    if (!session) return false;
    const result = await fetchLmsWithCookies({
      cookies: session.cookies,
      isAllowedPath: isAllowedLmsPath,
      origin: session.origin,
      path: "/my/",
    });
    session.cookies = result.cookies;
    this.setValue("lms", session);
    return result.response.ok && !isLmsLoginPage(await result.response.text());
  }

  async getLmsCredentials(): Promise<{ password: string; username: string } | null> {
    const session = this.getValue<LmsSession>("lms");
    if (!session || typeof session.username !== "string" || typeof session.password !== "string") {
      return null;
    }
    return { password: session.password, username: session.username };
  }

  getAttendanceCredentials(): { email: string; password: string } | null {
    const credentials = this.getValue<{ email: string; password: string }>("attendance-credentials");
    if (!credentials || typeof credentials.email !== "string" || typeof credentials.password !== "string") {
      return null;
    }
    return credentials;
  }

  saveAttendanceCredentials(credentials: { email: string; password: string }): void {
    this.deleteValues("attendance-refused");
    this.setValue("attendance-credentials", credentials);
  }

  /** What an AI assistant needs to work for this student after the browser is gone. */
  getAssistantLogin(): AssistantLogin | null {
    const lms = this.getValue<LmsSession>("lms");
    return lms ? { attendance: this.getAttendanceCredentials(), lms } : null;
  }

  async getDesktopPairingCode(): Promise<DesktopPairingCode | null> {
    const lms = await this.getLmsCredentials();
    const attendance = this.getAttendanceCredentials();
    if (!lms || !attendance || lms.username === attendance.email) return null;
    return {
      [lms.username]: lms.password,
      [attendance.email]: attendance.password,
    };
  }

  enableDesktopPairing(): void {
    this.setValue("desktop-pairing", true);
  }

  hasDesktopPairing(): boolean {
    return this.getValue<boolean>("desktop-pairing") === true;
  }

  disableDesktopPairing(): void {
    this.deleteValues("desktop-pairing");
  }

  /** A browser's request. A session that ended is renewed here, so the browser never has to ask about it first. */
  async openLms(input: LmsRequest): Promise<Response> {
    const signIns = this.signIns;
    const response = await this.relayLms(input);
    // A form belongs to the session that opened it, so only reads are repeated.
    if (input.method !== "GET" || !response.headers.get("content-type")?.includes("text/html")) return response;
    if (!isLmsLoginPage(await response.clone().text())) return response;
    return signIns !== this.signIns || await this.signIn() ? this.relayLms(input) : response;
  }

  async relayLms(input: LmsRequest): Promise<Response> {
    const session = this.getValue<LmsSession>("lms");
    if (!session) return Response.json({ error: "LMS session is missing." }, { status: 401 });
    const target = new URL(input.path, session.origin);
    if (target.origin !== session.origin || !isAllowedLmsPath(target.pathname)) {
      return Response.json({ error: "LMS path is not allowed." }, { status: 400 });
    }

    const headers = new Headers({ Accept: "*/*" });
    if (input.contentType) headers.set("Content-Type", input.contentType);
    const result = await fetchLmsWithCookies({
      body: input.body,
      cookies: session.cookies,
      headers,
      isAllowedPath: isAllowedLmsPath,
      method: input.method,
      origin: session.origin,
      path: target.toString(),
    });
    // A sign-in or sign-out during the request wins over the cookies this request started with.
    const cookies = JSON.stringify(session.cookies);
    const unchanged = JSON.stringify(this.getValue<LmsSession>("lms")?.cookies) === cookies;
    if (unchanged && JSON.stringify(result.cookies) !== cookies) this.setValue("lms", { ...session, cookies: result.cookies });
    if (unchanged) await this.keepAlive();
    return limitedResponse(result.response);
  }

  private async loginAttendance(
    credentials: { email: string; password: string },
  ): Promise<DesktopAuthResult> {
    try {
      const response = await fetchInTime(new URL("/api/auth/login", this.env.ATTENDANCE_PORTAL_URL), {
        body: JSON.stringify(credentials),
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        method: "POST",
      });
      const data = await readJsonIfPossible(response);
      const tokens = tokenValues(data);
      if (tokens) {
        this.setValue("attendance", tokens);
        this.setValue("attendance-credentials", credentials);
        await this.keepAlive();
        return { ok: true };
      }
      return {
        message: response.status === 401 || response.status === 403
          ? "Attendance credentials were rejected."
          : "Attendance login requires verification or returned an invalid response.",
        ok: false,
      };
    } catch (error) {
      console.error(JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
        message: "Attendance login request failed",
        stage: "attendance-login",
      }));
      return { message: "Could not reach the attendance portal.", ok: false };
    }
  }

  private async ensureDesktopCredentials(
    credentials: DesktopCredentials,
  ): Promise<DesktopAuthResult> {
    const entries = Object.entries(credentials);
    const lms = entries[0];
    const attendance = entries[1];
    if (!lms || !attendance || lms[0] === attendance[0]) {
      return { message: "Desktop credentials must contain LMS and attendance accounts.", ok: false };
    }

    const existingLms = this.getValue<LmsSession>("lms");
    if (
      !existingLms
      || existingLms.username !== lms[0]
      || existingLms.password !== lms[1]
    ) {
      if (!(await this.loginLms(lms[0], lms[1]))) {
        return { message: "LMS credentials were rejected.", ok: false };
      }
    }

    const attendanceCredentials = { email: attendance[0], password: attendance[1] };
    const existingAttendanceCredentials = this.getAttendanceCredentials();
    if (
      existingAttendanceCredentials
      && (
        existingAttendanceCredentials.email !== attendanceCredentials.email
        || existingAttendanceCredentials.password !== attendanceCredentials.password
      )
    ) {
      this.deleteValues("attendance", "attendance-credentials");
    }
    this.setValue("attendance-credentials", attendanceCredentials);
    if (!this.getValue<AttendanceTokens>("attendance")) {
      return this.loginAttendance(attendanceCredentials);
    }
    return { ok: true };
  }

  async syncAll(desktopCredentials?: DesktopCredentials, retryLms = true): Promise<FullSyncPayload> {
    if (desktopCredentials) {
      const authentication = await this.ensureDesktopCredentials(desktopCredentials);
      if (!authentication.ok) return { attendance: null, lms: null };
    }
    const lms = this.getValue<LmsSession>("lms");
    if (!lms) return { attendance: null, lms: null };

    const page = await fetchLmsWithCookies({
      cookies: lms.cookies,
      isAllowedPath: isAllowedLmsPath,
      origin: lms.origin,
      path: "/my/",
    });
    lms.cookies = page.cookies;
    const pageHtml = await page.response.text();
    if (!page.response.ok || isLmsLoginPage(pageHtml)) {
      if (retryLms && await this.signIn()) return this.syncAll(undefined, false);
      return { attendance: null, lms: null };
    }

    const sesskey = pageHtml.match(/"sesskey":"([^"]+)"/i)?.[1];
    if (!sesskey) {
      this.setValue("lms", lms);
      return { attendance: null, lms: null };
    }

    const now = Math.floor(Date.now() / 1000);
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60;
    const lmsBody = JSON.stringify([
      {
        index: 0,
        methodname: "core_calendar_get_action_events_by_timesort",
        args: {
          limitnum: 20,
          timesortfrom: now,
          limittononsuspendedevents: true,
        },
      },
      {
        index: 1,
        methodname: "core_calendar_get_action_events_by_timesort",
        args: {
          limitnum: 20,
          timesortfrom: thirtyDaysAgo,
          timesortto: now,
          limittononsuspendedevents: true,
        },
      },
      {
        index: 2,
        methodname: "core_course_get_enrolled_courses_by_timeline_classification",
        args: { offset: 0, limit: 0, classification: "inprogress", sort: "fullname" },
      },
    ]);
    // Both portals at once. One that is down does not take the other with it.
    let attendanceError: string | undefined;
    const attendanceSync = this.syncAttendance(!desktopCredentials).catch((error: unknown) => {
      attendanceError = error instanceof Error ? error.message : "Attendance could not be loaded.";
      console.error(JSON.stringify({ error: attendanceError, message: "Attendance sync failed" }));
      return null;
    });
    const lmsBatch = await fetchLmsWithCookies({
      body: lmsBody,
      cookies: lms.cookies,
      headers: { "Content-Type": "application/json" },
      isAllowedPath: isAllowedLmsPath,
      method: "POST",
      origin: lms.origin,
      path: `/lib/ajax/service.php?sesskey=${encodeURIComponent(sesskey)}`,
    });
    lms.cookies = lmsBatch.cookies;
    this.setValue("lms", lms);
    await this.keepAlive();

    const batchData = await readJsonIfPossible(lmsBatch.response);
    const lmsPayload = lmsBatch.response.ok
      ? { courses: Array.isArray(batchData) ? batchData[2] ?? null : null, timeline: Array.isArray(batchData) ? batchData.slice(0, 2) : null }
      : null;

    const attendance = await attendanceSync;
    return { attendance, attendanceError, lms: lmsPayload, reminderIds: this.listScheduledReminderIds() };
  }

  async syncDesktop(credentials: DesktopCredentials): Promise<DesktopSyncResult> {
    const authentication = await this.ensureDesktopCredentials(credentials);
    if (!authentication.ok) {
      return { code: "credentials", message: authentication.message, status: "failure" };
    }
    const payload = await this.syncAll(credentials);
    if (!payload.lms || !payload.attendance) {
      return {
        code: "upstream",
        message: "LMS or attendance data could not be synchronized.",
        status: "failure",
      };
    }
    const normalized = buildDesktopSnapshot(payload);
    return {
      snapshot: {
        generatedAt: Date.now(),
        timetable: normalized.timetable,
        notifications: normalized.notifications,
      },
      status: "success",
    };
  }

  /** Reads the attendance portal as this student. Null when it was never connected. */
  private async attendanceReader(): Promise<((path: string) => Promise<unknown>) | null> {
    let tokens = this.getValue<AttendanceTokens>("attendance");
    if (!tokens) {
      const credentials = this.getAttendanceCredentials();
      if (!credentials) return null;
      if (!(await this.loginAttendance(credentials)).ok) {
        throw new Error("Attendance authentication failed.");
      }
      tokens = this.getValue<AttendanceTokens>("attendance");
      if (!tokens) throw new Error("Attendance authentication returned no tokens.");
    }

    return async (path) => {
      const request = (): Promise<Response> => fetchInTime(
        new URL(path, this.env.ATTENDANCE_PORTAL_URL),
        { headers: { Accept: "application/json", Authorization: `Bearer ${tokens?.accessToken ?? ""}` } },
      );
      let response = await request();
      if (response.status === 401 && tokens) {
        tokens = await this.renewAttendance(tokens);
        if (!tokens) return null;
        response = await request();
      }
      if (!response.ok) {
        throw new Error(
          `Attendance request failed for ${path} (HTTP ${response.status}).`,
        );
      }
      const data = await readJsonIfPossible(response);
      if (data === null) {
        throw new Error(`Attendance request returned invalid JSON for ${path}.`);
      }
      const newTokens = tokenValues(data);
      if (newTokens) {
        tokens = newTokens;
        this.setValue("attendance", newTokens);
      }
      return data;
    };
  }

  /** One finished semester for Rewind, read here so the browser needs one request instead of one per course. */
  async readRewind(term: AcademicTermInfo): Promise<RewindSource | null> {
    const read = await this.attendanceReader();
    if (!read) return null;
    const inTerm = (path: string, termId: string) => read(`${path}?termId=${encodeURIComponent(termId)}`);
    const source = await readRewindSource(term, {
      attendance: async (termId) => portalAttendanceSchema.parse(await inTerm("/api/students/me/attendance", termId)),
      leaves: async () => leavePageSchema.parse(await read("/api/students/me/leaves")),
      sessions: async (courseId, termId) => portalCourseSessionsSchema.parse(
        await inTerm(`/api/students/me/courses/${encodeURIComponent(courseId)}/sessions`, termId),
      ),
      terms: async () => portalTermsSchema.parse(await read("/api/terms")),
    });
    await this.keepAlive();
    return source;
  }

  private async syncAttendance(withLeaves: boolean): Promise<FullSyncPayload["attendance"]> {
    const fetchJson = await this.attendanceReader();
    if (!fetchJson) return null;
    const [summary, terms, notifications, leaves] = await Promise.all([
      fetchJson("/api/students/me/attendance"),
      fetchJson("/api/terms").catch(() => null),
      fetchJson("/api/notifications").catch(() => null),
      withLeaves ? fetchJson("/api/students/me/leaves").catch(() => null) : undefined,
    ]);
    if (!summary) throw new Error("Attendance summary was empty.");

    const sessions: Record<string, unknown> = {};
    const courseIds = this.extractAttendanceCourseIds(summary);
    const sessionResults = await Promise.all(courseIds.map(async (courseId) => {
      try {
        const value = await fetchJson(`/api/students/me/courses/${encodeURIComponent(courseId)}/sessions`);
        sessions[courseId] = value;
        return true;
      } catch (error) {
        console.error(JSON.stringify({
          courseId,
          error: error instanceof Error ? error.message : "Unknown error",
          message: "Attendance course sessions request failed",
          stage: "attendance-sessions",
        }));
        return false;
      }
    }));
    if (courseIds.length > 0 && sessionResults.every((loaded) => !loaded)) {
      throw new Error("Attendance course sessions could not be loaded.");
    }
    await this.keepAlive();
    return { leaves, notifications, sessions, summary, terms };
  }

  private extractAttendanceCourseIds(value: unknown): string[] {
    if (typeof value !== "object" || value === null) return [];
    const record = value as Record<string, unknown>;
    const courses = record.courses ?? record.byCourse;
    if (!Array.isArray(courses)) return [];
    return courses.flatMap((course) => {
      if (typeof course !== "object" || course === null) return [];
      const id = (course as Record<string, unknown>).courseId;
      return typeof id === "string" ? [id] : typeof id === "number" ? [String(id)] : [];
    });
  }

  /** New tokens after the portal refused `used`. Requests that fail together share one renewal. */
  private renewAttendance(used: AttendanceTokens | null): Promise<AttendanceTokens | null> {
    const saved = this.getValue<AttendanceTokens>("attendance");
    if (saved && saved.accessToken !== used?.accessToken) return Promise.resolve(saved);
    this.renewal ??= this.requestAttendanceTokens(used).finally(() => { this.renewal = null; });
    return this.renewal;
  }

  private async requestAttendanceTokens(used: AttendanceTokens | null): Promise<AttendanceTokens | null> {
    if (used) {
      try {
        const refreshed = await this.refreshAttendanceTokens(used);
        if (refreshed) return refreshed;
      } catch (error) {
        console.error(JSON.stringify({
          error: error instanceof Error ? error.message : "Unknown error",
          message: "Attendance token refresh failed",
          stage: "attendance-refresh",
        }));
      }
    }
    const credentials = this.getAttendanceCredentials();
    // Trying a refused password again and again could lock the student's account.
    if (!credentials || this.isPaused("attendance-refused")) return null;
    if ((await this.loginAttendance(credentials)).ok) return this.getValue<AttendanceTokens>("attendance");
    this.pause("attendance-refused");
    return null;
  }

  /** Stops automatic sign-ins for a few minutes after one was refused. */
  protected pause(key: string): void {
    this.setValue(key, Date.now() + SIGN_IN_PAUSE_MS);
  }

  protected isPaused(key: string): boolean {
    return (this.getValue<number>(key) ?? 0) > Date.now();
  }

  private async refreshAttendanceTokens(tokens: AttendanceTokens): Promise<AttendanceTokens | null> {
    const response = await fetchInTime(new URL("/api/auth/refresh", this.env.ATTENDANCE_PORTAL_URL), {
      body: JSON.stringify({ refresh: tokens.refreshToken }),
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      method: "POST",
    });
    const refreshed = tokenValues(await readJsonIfPossible(response));
    if (!response.ok || !refreshed) {
      this.deleteValues("attendance");
      return null;
    }
    this.setValue("attendance", refreshed);
    return refreshed;
  }

  async relayAttendance(input: {
    body: ArrayBuffer | null;
    contentType: string | null;
    method: string;
    path: string;
  }): Promise<Response> {
    const target = new URL(input.path, this.env.ATTENDANCE_PORTAL_URL);
    if (
      target.origin !== this.env.ATTENDANCE_PORTAL_URL ||
      !ATTENDANCE_PATHS.some((pattern) => pattern.test(target.pathname))
    ) {
      return Response.json({ error: "Attendance path is not allowed." }, { status: 400 });
    }

    const headers = new Headers({ Accept: "application/json" });
    if (input.contentType) headers.set("Content-Type", input.contentType);
    let tokens = this.getValue<AttendanceTokens>("attendance");
    const isLogin = target.pathname.startsWith("/api/auth/login");
    const isRefresh = target.pathname === "/api/auth/refresh";
    if (tokens && !isLogin && !isRefresh) {
      headers.set("Authorization", `Bearer ${tokens.accessToken}`);
    }

    let response = await fetchInTime(target, {
      body: input.body,
      headers,
      method: input.method,
    });
    if (response.status === 401 && !isLogin && !isRefresh) {
      tokens = await this.renewAttendance(tokens);
      if (tokens) {
        headers.set("Authorization", `Bearer ${tokens.accessToken}`);
        response = await fetchInTime(target, {
          body: input.body,
          headers,
          method: input.method,
        });
      }
    }
    const responseData = await readJsonIfPossible(response);
    const newTokens = tokenValues(responseData);
    if (newTokens) this.setValue("attendance", newTokens);
    if (target.pathname === "/api/auth/logout" && response.ok) {
      this.deleteValues("attendance", "attendance-credentials", "desktop-pairing");
    }
    await this.keepAlive();
    return limitedResponse(response);
  }

  async logout(): Promise<void> {
    this.deleteValues("attendance", "attendance-credentials", "desktop-pairing", "lms", "push", "portal-poll-at", "portal-receipts", "push-enabled", "expires-at", "attendance-refused", "lms-refused");
    this.ctx.storage.sql.exec("DELETE FROM reminders");
    await this.ctx.storage.deleteAlarm();
  }

  async savePushSubscription(subscription: PushSubscription): Promise<void> {
    this.setValue("push", subscription);
    await this.scheduleNextAlarm();
  }

  async removePushSubscription(): Promise<void> {
    this.deleteValues("push");
    this.ctx.storage.sql.exec("DELETE FROM reminders");
    await this.scheduleNextAlarm();
  }

  /** Adds and drops reminders in one request. One that was already sent is not sent again. */
  async changeReminders({ add, remove }: ReminderChanges): Promise<void> {
    for (const id of remove) this.ctx.storage.sql.exec("DELETE FROM reminders WHERE id = ?", id);
    for (const reminder of add) {
      this.ctx.storage.sql.exec(
        `INSERT INTO reminders (id, title, body, due_at, url, sent_at)
         VALUES (?, ?, ?, ?, ?, NULL)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           body = excluded.body,
           due_at = excluded.due_at,
           url = excluded.url,
           sent_at = reminders.sent_at`,
        reminder.id,
        reminder.title,
        reminder.body,
        reminder.date,
        reminder.url ?? "/",
      );
    }
    await this.scheduleNextAlarm();
  }

  async clearReminders(): Promise<void> {
    this.ctx.storage.sql.exec("DELETE FROM reminders");
    await this.scheduleNextAlarm();
  }

  async hasPushSubscription(): Promise<boolean> {
    return this.getValue<PushSubscription>("push") !== null;
  }

  listScheduledReminderIds(): string[] {
    return this.ctx.storage.sql.exec<{id: string}>("SELECT id FROM reminders WHERE sent_at IS NULL").toArray().map((row) => row.id);
  }

  private async scheduleNextAlarm(): Promise<void> {
    const now = Date.now();
    let expiresAt = this.getValue<number>("expires-at");
    if (expiresAt === null) {
      expiresAt = now + SESSION_TTL_MS;
      this.setValue("expires-at", expiresAt);
    }
    const times = [expiresAt];
    const next = this.ctx.storage.sql.exec<{ due_at: number | null }>("SELECT MIN(due_at) AS due_at FROM reminders WHERE sent_at IS NULL").one().due_at;
    if (next !== null) times.push(next);
    await this.ctx.storage.setAlarm(Math.max(now + 1000, Math.min(...times)));
  }

  async alarm(): Promise<void> {
    const now = Date.now();
    const expiresAt = this.getValue<number>("expires-at");
    if (expiresAt !== null && expiresAt <= now) { await this.logout(); return; }
    const due = this.ctx.storage.sql
      .exec<ReminderRow>(
        `SELECT id, title, body, due_at, url, sent_at
         FROM reminders WHERE sent_at IS NULL AND due_at <= ? ORDER BY due_at`,
        now,
      )
      .toArray();
    const subscription = this.getValue<PushSubscription>("push");
    const privateKey = this.env.VAPID_PRIVATE_KEY;

    if (due.length === 0) { await this.scheduleNextAlarm(); return; }

    if (subscription && privateKey) {
      for (const reminder of due) {
        const response = await sendReminderPush({
          adminContact: this.env.VAPID_ADMIN_CONTACT,
          privateKey,
          reminder: {
            body: reminder.body,
            id: reminder.id,
            title: reminder.title,
            url: reminder.url,
          },
          subscription,
        });
        if (response.ok) {
          this.ctx.storage.sql.exec(
            "UPDATE reminders SET sent_at = ? WHERE id = ?",
            now,
            reminder.id,
          );
        } else if (response.status === 404 || response.status === 410) {
          this.deleteValues("push");
          this.ctx.storage.sql.exec("DELETE FROM reminders");
          break;
        } else {
          throw new Error(`Push service returned ${response.status}.`);
        }
      }
    }

    this.ctx.storage.sql.exec(
      "DELETE FROM reminders WHERE sent_at IS NOT NULL AND sent_at < ?",
      now - 7 * 24 * 60 * 60 * 1000,
    );
    await this.scheduleNextAlarm();
  }
}
