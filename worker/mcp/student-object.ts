import type { Approval, ApprovalAction, ApprovalState, UploadedFile } from "../../shared/assistant";
import { leavePageSchema } from "../../src/services/attendance/leave-schemas";
import { leaveErrorText, leaveState, mobileNumber, requestTrip } from "../../src/utils/leave";
import type { WorkerBindings } from "../bindings";
import { fromBase64, toBase64 } from "./base64";
import { removeSubmission, sendAssignment, sendFeedback, sendForumReply, type LmsDoor } from "./lms-sends";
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
const PER_DAY = 300;
/** Taken from the budget all students share, a few at a time. */
const SHARE = 10;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Facts that change a few times a semester, kept so that most questions need no request for them. */
const KEEP_MS: Readonly<Record<string, number>> = {
  "/api/students/me/contacts": 7 * DAY_MS,
  core_course_get_enrolled_courses_by_timeline_classification: 6 * 60 * 60 * 1000,
};
/** A real leave makes the advisor call the parents, so those are confirmed on the website only. */
const WEBSITE_ONLY: ReadonlySet<ApprovalAction["kind"]> = new Set(["leave", "withdrawLeave"]);
const LEAVES = "/api/students/me/leaves";
const RECONNECT = "Bunkialo could not sign in with the saved account. Try again in 5 minutes. If it still fails, ask the student to sign in to Bunkialo on the website and reconnect this assistant.";

export type StoredFile = { name: string; type: string; base64: string };
type AjaxCall = { methodname: string; args: Record<string, unknown> };
type ApprovalRow = { id: string; state: ApprovalState; message: string | null; action: string; files: string; expires_at: number };


/**
 * One student as their AI assistants see them, named by roll number. It holds its own login, so signing out of a
 * browser does not cut the assistant off, and it lapses after 30 days without use.
 * Anything that changes the student's accounts waits here until the student approves it on the website or in the card.
 */
export class McpStudent extends UserSession {
  /** Recent answers, in memory only. */
  private readonly recent = new Map<string, { at: number; value: Promise<string> }>();
  private minute: number[] = [];
  private signingIn: Promise<boolean> | null = null;
  private signIns = 0;
  private taking: Promise<number> | null = null;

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
      CREATE TABLE IF NOT EXISTS kept (key TEXT PRIMARY KEY, value TEXT NOT NULL, until INTEGER NOT NULL);
    `);
  }

  async adoptLogin({ attendance, lms }: AssistantLogin): Promise<void> {
    this.setValue("lms", lms);
    this.setValue("login", { password: lms.password, username: lms.username });
    if (attendance) this.saveAttendanceCredentials(attendance);
    this.deleteValues("app-refused", "attendance", "lms-refused", "sesskey");
    this.forget();
    await this.keepAlive();
  }

  /** Whether the phone that signed this knows the saved password. A wrong one makes the next try wait. */
  async isSignedByStudent(text: string, signature: string): Promise<boolean> {
    const login = this.getValue<{ password: string }>("login");
    if (!login || this.isPaused("app-refused")) return false;
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", encoder.encode(login.password), { hash: "SHA-256", name: "HMAC" }, false, ["verify"]);
    const bytes = Uint8Array.from(signature.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));
    const known = await crypto.subtle.verify("HMAC", key, bytes, encoder.encode(text));
    if (!known) this.pause("app-refused");
    return known;
  }

  /** Every request extends the 30 days, but writing that down once a day is enough. */
  protected override async keepAlive(): Promise<void> {
    if ((this.getValue<number>("expires-at") ?? 0) < Date.now() + 29 * DAY_MS) await super.keepAlive();
  }

  /** Counts one portal request, or refuses it. Every assistant's read passes here before anything is sent. */
  private async countRequest(): Promise<void> {
    const now = Date.now();
    this.minute = this.minute.filter((at) => at > now - 60_000);
    if (this.minute.length >= PER_MINUTE) throw new Error("Too many requests at once. Wait a minute, then ask for less.");
    const today = Math.floor(now / DAY_MS);
    this.minute.push(now);
    for (;;) {
      const saved = this.getValue<{ count: number; day: number; left: number }>("used");
      const { count, left } = saved?.day === today ? saved : { count: 0, left: 0 };
      if (count >= PER_DAY) throw new Error("This student has reached today's limit for assistants. It works again tomorrow. Do not try again today.");
      if (left > 0) {
        this.setValue("used", { count: count + 1, day: today, left: left - 1 });
        return;
      }
      this.taking ??= this.env.MCP_BUDGET.getByName("all").take(today, SHARE).then((granted) => {
        this.setValue("used", { count, day: today, left: granted });
        return granted;
      }).finally(() => { this.taking = null; });
      if (!(await this.taking)) throw new Error("Bunkialo's assistants have reached today's limit for everyone. They work again tomorrow. Do not try again today.");
    }
  }

  private forget(): void {
    this.recent.clear();
    this.ctx.storage.sql.exec("DELETE FROM kept");
  }

  /** Like `read`, for facts that stay the same for days. These outlast the object's memory. */
  private async readKept(key: string, keepMs: number | undefined, load: () => Promise<string>): Promise<string> {
    if (!keepMs) return this.read(key, load);
    const [saved] = this.ctx.storage.sql.exec<{ value: string }>("SELECT value FROM kept WHERE key = ? AND until > ?", key, Date.now()).toArray();
    if (saved) return saved.value;
    const value = await this.read(key, load);
    this.ctx.storage.sql.exec("INSERT OR REPLACE INTO kept (key, value, until) VALUES (?, ?, ?)", key, value, Date.now() + keepMs);
    return value;
  }

  /** Repeated and simultaneous reads share one request. Failures are not kept. */
  private read(key: string, load: () => Promise<string>): Promise<string> {
    const now = Date.now();
    for (const [name, { at }] of this.recent) if (at <= now - FRESH_MS) this.recent.delete(name);
    const saved = this.recent.get(key);
    if (saved) return saved.value;
    const value = this.countRequest().then(load);
    this.recent.set(key, { at: now, value });
    value.catch((error: unknown) => {
      if (this.recent.get(key)?.value === value) this.recent.delete(key);
      // The path without its ids, so the log says what fails and not whose.
      console.error(JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
        message: "MCP read failed",
        path: key.startsWith("/") ? key.split("?", 1)[0].replace(/[^/]*\d[^/]*/g, "*") : "ajax",
      }));
    });
    return value;
  }

  override async logout(): Promise<void> {
    this.deleteValues("login", "lms-refused", "sesskey", "used");
    this.forget();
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
  async file(path: string, limit: number): Promise<{ bytes: ArrayBuffer | null; name: string; type: string }> {
    await this.countRequest();
    const response = await this.requestLms(path);
    const type = response.headers.get("content-type") ?? "application/octet-stream";
    const sent = response.headers.get("content-disposition") ?? "";
    const encoded = sent.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
    const name = encoded ? decodeURIComponent(encoded) : sent.match(/filename="?([^";]+)/i)?.[1] ?? path.split("?", 1)[0].split("/").pop() ?? "";
    const chunks: Uint8Array[] = [];
    let size = 0;
    // The LMS does not always say how large a file is, so it is counted while reading.
    for await (const chunk of response.body ?? []) {
      size += chunk.byteLength;
      if (size > limit) return { bytes: null, name, type };
      chunks.push(chunk);
    }
    return { bytes: await new Blob(chunks).arrayBuffer(), name, type };
  }

  /** Several portal answers and page calls in one trip here. One that fails does not take the others with it. */
  async overview(paths: string[], calls: AjaxCall[]): Promise<{ error: string | null; text: string }[]> {
    const answers = await Promise.allSettled([...paths.map((path) => this.portal(path)), this.ajax(calls)]);
    return answers.map((result) => result.status === "fulfilled"
      ? { error: null, text: result.value }
      : { error: result.reason instanceof Error ? result.reason.message : "It could not be read.", text: "" });
  }

  /** Moodle's own page calls, in one request. Returns each call's data. */
  ajax(calls: AjaxCall[]): Promise<string> {
    return this.readKept(JSON.stringify(calls), calls.length === 1 ? KEEP_MS[calls[0].methodname] : undefined, async () => {
      try {
        return await this.freshAjax(calls);
      } catch {
        // The saved key may belong to a session that has ended. These calls only read, so once more is safe.
        this.deleteValues("sesskey");
        this.recent.delete("/my/");
        return this.freshAjax(calls);
      }
    });
  }

  /** The key Moodle wants with every call. It lasts as long as the session, so its page is opened once. */
  private async sesskey(): Promise<string> {
    const saved = this.getValue<string>("sesskey");
    if (saved) return saved;
    const key = (await this.page("/my/")).html.match(/"sesskey":"([^"]+)"/i)?.[1];
    if (!key) throw new Error("The LMS did not open properly. Try again.");
    this.setValue("sesskey", key);
    return key;
  }

  private async freshAjax(calls: AjaxCall[]): Promise<string> {
    const sesskey = await this.sesskey();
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
    return this.readKept(path, KEEP_MS[path], () => this.freshPortal(path));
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

  /**
   * What the card in the chat shows, and the key it needs to answer. Chat apps keep the key from the assistant,
   * so a tool call the assistant makes by itself is refused.
   */
  async openCard(id: string): Promise<{ approval: Approval; key: string | null } | null> {
    const approval = this.getApproval(id);
    if (!approval) return null;
    const open = approval.state === "waiting" && !WEBSITE_ONLY.has(approval.action.kind);
    return { approval, key: open ? await this.cardKey(id) : null };
  }

  async decideInCard(id: string, key: string, approved: boolean): Promise<Approval | null> {
    const approval = this.getApproval(id);
    if (!approval) return null;
    if (WEBSITE_ONLY.has(approval.action.kind) || key !== await this.cardKey(id)) {
      throw new Error("Only the student can answer this, in the card or on the Bunkialo website. Show them the link.");
    }
    return this.decide(id, approved);
  }

  private async cardKey(id: string): Promise<string> {
    let secret = this.getValue<string>("card-secret");
    if (!secret) {
      secret = crypto.randomUUID();
      this.setValue("card-secret", secret);
    }
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${secret}:${id}`));
    return toBase64(new Uint8Array(hash));
  }

  /** The student's answer, from the website or the card. An approved action runs once, whatever happens. */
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
      const files = [...stored.map(({ name, type, base64 }) => ({ bytes: fromBase64(base64), name, type })), ...added];
      this.settle(id, "done", await this.send(approval.action, files));
    } catch (error) {
      this.settle(id, "failed", error instanceof Error ? error.message : "It could not be sent.");
    }
    this.recent.clear();
    return this.getApproval(id);
  }

  /** One file an assistant wants to send, for the student to look at first. */
  getApprovalFile(id: string, index: number): UploadedFile | null {
    const files = JSON.parse(this.approvalRow(id)?.files ?? "[]") as StoredFile[];
    const file = files[index];
    return file ? { bytes: fromBase64(file.base64), name: file.name, type: file.type } : null;
  }

  private send(action: ApprovalAction, files: UploadedFile[]): Promise<string> {
    const lms: LmsDoor = {
      origin: this.lmsOrigin(),
      page: (path) => this.freshPage(path),
      post: (path, body, contentType = "application/x-www-form-urlencoded") => this.requestLms(path, { body, contentType }),
    };
    switch (action.kind) {
      case "assignment": return sendAssignment(lms, action, files);
      case "removeSubmission": return removeSubmission(lms, action);
      case "feedback": return sendFeedback(lms, action);
      case "forumReply": return sendForumReply(lms, action);
      case "leave": return this.sendLeave(action);
      case "withdrawLeave": return this.withdrawLeave(action);
    }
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
