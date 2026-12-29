import type { Approval, ApprovalAction, ApprovalState, UploadedFile } from "../../shared/assistant";
import { leavePageSchema } from "../../src/services/attendance/leave-schemas";
import {
  assignmentEditPath, draftUploadFields, isSubmissionSaved, parseAssignmentEditSession, submissionFields, submissionFilesProblem,
} from "../../src/utils/assignment-page";
import { leaveErrorText, leaveState, mobileNumber, requestTrip } from "../../src/utils/leave";
import type { WorkerBindings } from "../bindings";
import { fromBase64 } from "./base64";
import { isLmsLoginPage } from "../lms/login-check";
import { type AssistantLogin, UserSession } from "../session-object";

const APPROVAL_TTL_MS = 60 * 60 * 1000;
/** After this long without a result, the object was restarted while sending. */
const SENDING_MS = 5 * 60 * 1000;
const MAX_WAITING = 20;
/** The same question asked again within this time gets the same answer. */
const FRESH_MS = 30 * 1000;
/** Requests to the college portals for one student. An assistant stuck in a loop stops here. */
const PER_MINUTE = 60;
const PER_DAY = 2000;
const DAY_MS = 24 * 60 * 60 * 1000;
const LEAVES = "/api/students/me/leaves";
const RECONNECT = "Bunkialo could not sign in with the saved account. Try again in 5 minutes. If it still fails, ask the student to sign in to Bunkialo on the website and reconnect this assistant.";

export type StoredFile = { name: string; type: string; base64: string };
type ApprovalRow = { id: string; state: ApprovalState; message: string | null; action: string; files: string; expires_at: number };


/**
 * One student as their AI assistants see them, named by roll number. It holds its own login, so signing out of a
 * browser does not cut the assistant off, and it lapses after 30 days without use.
 * Anything that changes the student's accounts waits here until the student approves it on the website.
 */
export class McpStudent extends UserSession {
  /** Recent answers, in memory only. */
  private readonly recent = new Map<string, { at: number; value: Promise<string> }>();
  private minute: number[] = [];
  private signingIn: Promise<boolean> | null = null;
  private signIns = 0;

  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    super(ctx, env);
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS approvals (
        id TEXT PRIMARY KEY,
        state TEXT NOT NULL,
        message TEXT,
        action TEXT NOT NULL,
        files TEXT NOT NULL,
        expires_at INTEGER NOT NULL
      );
    `);
  }

  async adoptLogin({ attendance, lms }: AssistantLogin): Promise<void> {
    this.setValue("lms", lms);
    this.setValue("login", { password: lms.password, username: lms.username });
    if (attendance) this.saveAttendanceCredentials(attendance);
    this.deleteValues("attendance", "lms-refused");
    this.recent.clear();
    await this.keepAlive();
  }

  /** Every request extends the 30 days, but writing that down once a day is enough. */
  protected override async keepAlive(): Promise<void> {
    if ((this.getValue<number>("expires-at") ?? 0) < Date.now() + 29 * DAY_MS) await super.keepAlive();
  }

  private countRequest(): void {
    const now = Date.now();
    this.minute = this.minute.filter((at) => at > now - 60_000);
    if (this.minute.length >= PER_MINUTE) throw new Error("Too many requests at once. Wait a minute, then ask for less.");
    const today = Math.floor(now / DAY_MS);
    const used = this.getValue<{ count: number; day: number }>("used");
    const count = used?.day === today ? used.count : 0;
    if (count >= PER_DAY) throw new Error("This student has reached today's limit for assistants. It works again tomorrow.");
    this.minute.push(now);
    this.setValue("used", { count: count + 1, day: today });
  }

  /** Repeated and simultaneous reads share one request. Failures are not kept. */
  private read(key: string, load: () => Promise<string>): Promise<string> {
    const now = Date.now();
    for (const [name, { at }] of this.recent) if (at <= now - FRESH_MS) this.recent.delete(name);
    const saved = this.recent.get(key);
    if (saved) return saved.value;
    this.countRequest();
    const value = load();
    this.recent.set(key, { at: now, value });
    value.catch(() => { if (this.recent.get(key)?.value === value) this.recent.delete(key); });
    return value;
  }

  override async logout(): Promise<void> {
    this.deleteValues("login", "lms-refused", "used");
    this.recent.clear();
    this.ctx.storage.sql.exec("DELETE FROM approvals");
    await super.logout();
  }

  /** Signs in once for every request that found the session ended. */
  private signIn(): Promise<boolean> {
    this.signingIn ??= (async () => {
      const login = this.getValue<{ password: string; username: string }>("login");
      // Trying a refused password again and again could lock the student's account.
      if (!login || this.isPaused("lms-refused")) return false;
      const accepted = await this.loginLms(login.username, login.password);
      if (accepted) this.signIns += 1;
      else this.pause("lms-refused");
      return accepted;
    })().finally(() => { this.signingIn = null; });
    return this.signingIn;
  }

  /** One LMS request, signing in again when Moodle has ended the session. */
  private async requestLms(
    path: string,
    post?: { body: ArrayBuffer | string; contentType: string },
  ): Promise<Response> {
    for (let attempt = 0; ; attempt += 1) {
      const signIns = this.signIns;
      const response = await this.relayLms({
        body: typeof post?.body === "string" ? new TextEncoder().encode(post.body).buffer as ArrayBuffer : post?.body ?? null,
        contentType: post?.contentType ?? null,
        method: post ? "POST" : "GET",
        path,
      });
      const isPage = response.headers.get("content-type")?.includes("text/html") ?? false;
      const signedOut = response.status === 401 || (isPage && isLmsLoginPage(await response.clone().text()));
      if (!signedOut) {
        if (!response.ok) throw new Error(`The LMS answered with an error (${response.status}).`);
        return response;
      }
      // A form belongs to the session that opened it, so only reads are repeated.
      if (attempt > 0 || post) throw new Error(RECONNECT);
      if (signIns === this.signIns && !(await this.signIn())) throw new Error(RECONNECT);
    }
  }

  private async freshPage(path: string): Promise<{ html: string; origin: string }> {
    const html = await (await this.requestLms(path)).text();
    return { html, origin: this.lmsOrigin() };
  }

  private lmsOrigin(): string {
    return this.getValue<{ origin: string }>("lms")?.origin ?? "";
  }

  async page(path: string): Promise<{ html: string; origin: string }> {
    const html = await this.read(path, async () => (await this.freshPage(path)).html);
    return { html, origin: this.lmsOrigin() };
  }

  /** One file, or no bytes when it is larger than `limit`. */
  async file(path: string, limit: number): Promise<{ bytes: ArrayBuffer | null; type: string }> {
    this.countRequest();
    const response = await this.requestLms(path);
    const type = response.headers.get("content-type") ?? "application/octet-stream";
    const chunks: Uint8Array[] = [];
    let size = 0;
    // The LMS does not always say how large a file is, so it is counted while reading.
    for await (const chunk of response.body ?? []) {
      size += chunk.byteLength;
      if (size > limit) return { bytes: null, type };
      chunks.push(chunk);
    }
    return { bytes: await new Blob(chunks).arrayBuffer(), type };
  }

  /** Moodle's own page calls, in one request. Returns each call's data. */
  ajax(calls: { methodname: string; args: Record<string, unknown> }[]): Promise<string> {
    return this.read(JSON.stringify(calls), async () => {
      try {
        return await this.freshAjax(calls);
      } catch {
        // The page's key may belong to a session that has ended. These calls only read, so once more is safe.
        this.recent.delete("/my/");
        return this.freshAjax(calls);
      }
    });
  }

  private async freshAjax(calls: { methodname: string; args: Record<string, unknown> }[]): Promise<string> {
    const { html } = await this.page("/my/");
    const sesskey = html.match(/"sesskey":"([^"]+)"/i)?.[1];
    if (!sesskey) throw new Error("The LMS did not open properly. Try again.");
    const response = await this.requestLms(`/lib/ajax/service.php?sesskey=${encodeURIComponent(sesskey)}`, {
      body: JSON.stringify(calls.map((call, index) => ({ index, ...call }))),
      contentType: "application/json",
    });
    const text = await response.text();
    // Moodle reports its errors with a normal status, and an empty list would look like "nothing due".
    const answers: unknown = JSON.parse(text);
    const failed = !Array.isArray(answers) || answers.some((answer: { error?: unknown }) => answer.error);
    if (failed) throw new Error("The LMS answered with an error. Try again in a minute.");
    return text;
  }

  /** JSON from the attendance portal, as text. */
  portal(path: string): Promise<string> {
    return this.read(path, () => this.freshPortal(path));
  }

  private async freshPortal(path: string): Promise<string> {
    if (!this.getAttendanceCredentials()) {
      throw new Error("The attendance portal is not connected. Ask the student to sign in to it in Bunkialo, then reconnect.");
    }
    const response = await this.relayAttendance({ body: null, contentType: null, method: "GET", path });
    if (response.status === 401 || response.status === 403) throw new Error(RECONNECT);
    if (!response.ok) throw new Error(`The attendance portal answered with an error (${response.status}).`);
    return response.text();
  }

  requestApproval(action: ApprovalAction, files: StoredFile[] = []): string {
    const now = Date.now();
    this.ctx.storage.sql.exec("DELETE FROM approvals WHERE expires_at < ?", now - 24 * APPROVAL_TTL_MS);
    // Asking twice for the same thing gives the same link, so approving both cannot send it twice.
    const waiting = this.ctx.storage.sql.exec<ApprovalRow>(
      "SELECT * FROM approvals WHERE state = 'waiting' AND expires_at > ?", now,
    ).toArray();
    const same = waiting.find((row) => row.action === JSON.stringify(action) && row.files === JSON.stringify(files));
    if (same) return same.id;
    if (waiting.length >= MAX_WAITING) throw new Error("Too many requests are waiting for the student. Ask them to answer those first.");
    const id = crypto.randomUUID();
    this.ctx.storage.sql.exec(
      "INSERT INTO approvals (id, state, message, action, files, expires_at) VALUES (?, 'waiting', NULL, ?, ?, ?)",
      id, JSON.stringify(action), JSON.stringify(files), now + APPROVAL_TTL_MS,
    );
    return id;
  }

  private approvalRow(id: string): ApprovalRow | null {
    return this.ctx.storage.sql.exec<ApprovalRow>("SELECT * FROM approvals WHERE id = ?", id).toArray()[0] ?? null;
  }

  getApproval(id: string): Approval | null {
    const row = this.approvalRow(id);
    if (!row) return null;
    const action = JSON.parse(row.action) as ApprovalAction;
    if (row.expires_at > Date.now()) return { action, id, message: row.message, state: row.state };
    if (row.state === "sending") {
      return { action, id, message: "The result was lost. Check on the portal whether it arrived before trying again.", state: "failed" };
    }
    return { action, id, message: row.message, state: row.state === "waiting" ? "expired" : row.state };
  }

  private settle(id: string, state: ApprovalState, message: string | null): void {
    this.ctx.storage.sql.exec(
      "UPDATE approvals SET state = ?, message = ?, files = '[]', expires_at = ? WHERE id = ?",
      state, message, Date.now() + (state === "sending" ? SENDING_MS : APPROVAL_TTL_MS), id,
    );
  }

  /** The student's answer. Only the website calls this, never a tool. An approved action runs once, whatever happens. */
  async decide(id: string, approved: boolean, added: UploadedFile[] = []): Promise<Approval | null> {
    const approval = this.getApproval(id);
    if (approval?.state !== "waiting") return approval;
    if (!approved) {
      this.settle(id, "declined", null);
      return this.getApproval(id);
    }
    const stored = JSON.parse(this.approvalRow(id)?.files ?? "[]") as StoredFile[];
    // Claimed before the first await, so a second tap finds nothing left to send.
    this.settle(id, "sending", null);
    try {
      const { action } = approval;
      const message = action.kind === "assignment"
        ? await this.sendAssignment(action, [
            ...stored.map(({ name, type, base64 }) => ({ bytes: fromBase64(base64), name, type })),
            ...added,
          ])
        : action.kind === "leave" ? await this.sendLeave(action) : await this.withdrawLeave(action);
      this.settle(id, "done", message);
    } catch (error) {
      this.settle(id, "failed", error instanceof Error ? error.message : "It could not be sent.");
    }
    this.recent.clear();
    return this.getApproval(id);
  }

  private async sendAssignment(
    action: Extract<ApprovalAction, { kind: "assignment" }>,
    files: UploadedFile[],
  ): Promise<string> {
    const { html, origin } = await this.freshPage(assignmentEditPath(action.assignmentId));
    let session = parseAssignmentEditSession(html, action.assignmentId, origin);
    if (!files.length && !action.text) throw new Error("There was nothing to submit. Add a file.");
    if (action.text && !session.supportsOnlineTextSubmission) throw new Error("This assignment takes files, not text.");
    if (files.length) {
      const problem = submissionFilesProblem(session, files.map(({ name, bytes }) => ({ name, size: bytes.byteLength })));
      if (problem) throw new Error(problem);
      if (!session.uploadRepositoryId) throw new Error("The LMS does not allow uploads for this assignment.");
    }
    for (const file of files) {
      const form = new FormData();
      form.append("repo_upload_file", new File([file.bytes], file.name, { type: file.type }));
      for (const [name, value] of draftUploadFields(session, file.name)) form.append(name, value);
      const encoded = new Response(form);
      const response = await this.requestLms("/repository/repository_ajax.php?action=upload", {
        body: await encoded.arrayBuffer(),
        contentType: encoded.headers.get("content-type") ?? "multipart/form-data",
      });
      const result = await response.json<{ error?: string; event?: string; itemid?: string | number }>();
      if (result.error) throw new Error(result.error);
      session = { ...session, draftItemId: String(result.itemid ?? session.draftItemId) };
    }
    const text = action.text?.split(/\n{2,}/).map((paragraph) =>
      `<p>${paragraph.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`).join("");
    const saved = await this.requestLms(session.formActionUrl, {
      body: submissionFields(session, session.draftItemId, text).toString(),
      contentType: "application/x-www-form-urlencoded",
    });
    if (!isSubmissionSaved(await saved.text())) {
      throw new Error("The LMS did not confirm the submission. Check the assignment before trying again.");
    }
    return "Submitted on the LMS.";
  }

  private postLeave(path: string, body: Record<string, string>): Promise<Response> {
    return this.relayAttendance({
      body: new TextEncoder().encode(JSON.stringify(body)).buffer as ArrayBuffer,
      contentType: "application/json",
      method: "POST",
      path,
    });
  }

  private async sendLeave(action: Extract<ApprovalAction, { kind: "leave" }>): Promise<string> {
    const sameTime = async () => {
      const { longLeaveDays, requests } = leavePageSchema.parse(JSON.parse(await this.freshPortal(LEAVES)));
      return requests.filter((request) => requestTrip(request).exitAt === action.exitAt &&
        !["rejected", "withdrawn"].includes(leaveState(request, longLeaveDays, Date.now()).kind));
    };
    if ((await sameTime()).length) throw new Error("There is already a leave for this time, so nothing was sent.");
    const exitAt = new Date(action.exitAt).toISOString();
    const returnAt = new Date(action.returnAt).toISOString();
    const response = await this.postLeave(LEAVES, {
      contactNumber: mobileNumber(action.phone) ?? action.phone,
      destinationAddress: action.destination,
      fromDate: action.fromDate,
      intendedExitAt: exitAt,
      intendedReturnAt: returnAt,
      reason: action.reason,
      toDate: action.toDate,
    }).catch(() => null);
    if (response?.ok) return "Sent to the advisor.";
    if (response && response.status < 500) throw new Error(await refusal(response));
    // No clear answer. Look before saying whether it arrived, and never send twice.
    if ((await sameTime()).length) return "Sent to the advisor.";
    throw new Error("The portal did not answer, and the leave is not in the list. It was not sent.");
  }

  private async withdrawLeave(action: Extract<ApprovalAction, { kind: "withdrawLeave" }>): Promise<string> {
    const response = await this.postLeave(`${LEAVES}/${encodeURIComponent(action.leaveId)}/withdraw`, { reason: action.reason });
    if (!response.ok) throw new Error(await refusal(response));
    return "The leave was withdrawn.";
  }
}

const refusal = async (response: Response): Promise<string> => {
  const body: unknown = await response.json().catch(() => null);
  const code = typeof body === "object" && body !== null && "error" in body ? body.error : undefined;
  return leaveErrorText(typeof code === "string" ? code : undefined);
};
