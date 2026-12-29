import type { Approval, ApprovalAction, ApprovalState, UploadedFile } from "../../shared/assistant";
import { leavePageSchema } from "../../src/services/attendance/leave-schemas";
import {
  assignmentEditPath, draftUploadFields, isSubmissionSaved, parseAssignmentEditSession, submissionFields, submissionFilesProblem,
} from "../../src/utils/assignment-page";
import { leaveErrorText, mobileNumber } from "../../src/utils/leave";
import type { WorkerBindings } from "../bindings";
import { fromBase64 } from "./base64";
import { isLmsLoginPage } from "../lms/login-check";
import { type AssistantLogin, UserSession } from "../session-object";

const APPROVAL_TTL_MS = 60 * 60 * 1000;
const LEAVES = "/api/students/me/leaves";
const RECONNECT = "Bunkialo could not sign in with the saved account. Ask the student to remove and reconnect Bunkialo.";

export type StoredFile = { name: string; type: string; base64: string };
type ApprovalRow = { id: string; state: ApprovalState; message: string | null; action: string; files: string; expires_at: number };


/**
 * One student as their AI assistants see them, named by roll number. It holds its own login, so signing out of a
 * browser does not cut the assistant off, and it lapses after 30 days without use.
 * Anything that changes the student's accounts waits here until the student approves it on the website.
 */
export class McpStudent extends UserSession {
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
    this.deleteValues("attendance");
    await this.keepAlive();
  }

  override async logout(): Promise<void> {
    this.deleteValues("login");
    this.ctx.storage.sql.exec("DELETE FROM approvals");
    await super.logout();
  }

  /** One LMS request, signing in again when Moodle has ended the session. */
  private async requestLms(
    path: string,
    post?: { body: ArrayBuffer | string; contentType: string },
  ): Promise<Response> {
    const login = this.getValue<{ password: string; username: string }>("login");
    if (!login) throw new Error(RECONNECT);
    for (let attempt = 0; ; attempt += 1) {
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
      if (attempt > 0 || post || !(await this.loginLms(login.username, login.password))) throw new Error(RECONNECT);
    }
  }

  async page(path: string): Promise<{ html: string; origin: string }> {
    const html = await (await this.requestLms(path)).text();
    return { html, origin: this.getValue<{ origin: string }>("lms")?.origin ?? "" };
  }

  async file(path: string): Promise<{ bytes: ArrayBuffer; type: string }> {
    const response = await this.requestLms(path);
    return { bytes: await response.arrayBuffer(), type: response.headers.get("content-type") ?? "application/octet-stream" };
  }

  /** Moodle's own page calls, in one request. Returns each call's data. */
  async ajax(calls: { methodname: string; args: Record<string, unknown> }[]): Promise<string> {
    const { html } = await this.page("/my/");
    const sesskey = html.match(/"sesskey":"([^"]+)"/i)?.[1];
    if (!sesskey) throw new Error("The LMS did not open properly. Try again.");
    const response = await this.requestLms(`/lib/ajax/service.php?sesskey=${encodeURIComponent(sesskey)}`, {
      body: JSON.stringify(calls.map((call, index) => ({ index, ...call }))),
      contentType: "application/json",
    });
    return response.text();
  }

  /** JSON from the attendance portal, as text. */
  async portal(path: string): Promise<string> {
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
    const expired = row.state === "waiting" && row.expires_at <= Date.now();
    return {
      action: JSON.parse(row.action) as ApprovalAction,
      id,
      message: row.message,
      state: expired ? "expired" : row.state,
    };
  }

  private settle(id: string, state: ApprovalState, message: string | null): void {
    this.ctx.storage.sql.exec("UPDATE approvals SET state = ?, message = ?, files = '[]' WHERE id = ?", state, message, id);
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
    return this.getApproval(id);
  }

  private async sendAssignment(
    action: Extract<ApprovalAction, { kind: "assignment" }>,
    files: UploadedFile[],
  ): Promise<string> {
    const { html, origin } = await this.page(assignmentEditPath(action.assignmentId));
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
    const { requests } = leavePageSchema.parse(JSON.parse(await this.portal(LEAVES)));
    const arrived = requests.some((request) =>
      request.status !== "WITHDRAWN" && request.exitAt && Date.parse(request.exitAt) === action.exitAt);
    if (arrived) return "Sent to the advisor.";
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
