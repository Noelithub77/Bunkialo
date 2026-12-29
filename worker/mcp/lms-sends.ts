import type { ApprovalAction, UploadedFile } from "../../shared/assistant";
import { submitFeedbackWithTransport } from "../../src/services/feedback-submission";
import {
  assignmentEditPath, draftDeleteFields, draftUploadFields, isSubmissionSaved, parseAssignmentDetails, parseAssignmentEditSession,
  removeSubmissionFields, submissionFields, submissionFilesProblem,
} from "../../src/utils/assignment-page";
import { getAttr, parseHtml, querySelector, querySelectorAll } from "../../src/utils/html-parser";
import { parseLmsForumPosts } from "../../src/utils/lms-forum";

type Action<Kind extends ApprovalAction["kind"]> = Extract<ApprovalAction, { kind: Kind }>;

/** The student's signed-in LMS. Pages are always fresh here, and a post is never repeated. */
export interface LmsDoor {
  origin: string;
  page: (path: string) => Promise<{ html: string; origin: string }>;
  post: (path: string, body: ArrayBuffer | string, contentType?: string) => Promise<Response>;
}

const pathOf = (url: string): string => {
  const { pathname, search } = new URL(url);
  return `${pathname}${search}`;
};

const toHtml = (text: string): string => text.split(/\n{2,}/).map((paragraph) =>
  `<p>${paragraph.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`).join("");

/** The hidden fields and the target of the page's form that holds `selector`. */
const formWith = (html: string, selector: string, pageUrl: string) => {
  const form = querySelectorAll(parseHtml(html), "form").find((candidate) => querySelector(candidate, selector));
  if (!form) return null;
  const fields = new URLSearchParams();
  for (const input of querySelectorAll(form, "input[type='hidden'][name]")) {
    fields.set(getAttr(input, "name") ?? "", getAttr(input, "value") ?? "");
  }
  return { fields, form, path: pathOf(new URL(getAttr(form, "action") || pageUrl, pageUrl).href) };
};

export async function sendAssignment(lms: LmsDoor, action: Action<"assignment">, files: UploadedFile[]): Promise<string> {
  const { html, origin } = await lms.page(assignmentEditPath(action.assignmentId));
  let session = parseAssignmentEditSession(html, action.assignmentId, origin);
  if (!files.length && !action.text) throw new Error("There was nothing to submit. Add a file.");
  if (action.text && !session.supportsOnlineTextSubmission) throw new Error("This assignment takes files, not text.");

  if (files.length) {
    // The form starts with the files already handed in. A new file with the same name would be set aside silently.
    const view = await lms.page(`/mod/assign/view.php?id=${action.assignmentId}`);
    const earlier = parseAssignmentDetails(view.html, action.assignmentId, view.origin).submittedFiles ?? [];
    const names = new Set(files.map(({ name }) => name));
    const removed = earlier.filter(({ name }) => action.replace || names.has(name));
    const kept = earlier.filter((file) => !removed.includes(file));
    const problem = submissionFilesProblem(session, files.map(({ name, bytes }) => ({ name, size: bytes.byteLength })));
    if (problem) throw new Error(problem);
    if (session.maxFiles !== null && session.maxFiles >= 0 && kept.length + files.length > session.maxFiles) {
      throw new Error(`Only ${session.maxFiles} files fit, and ${kept.length} are already there. Ask to replace them.`);
    }
    if (!session.uploadRepositoryId) throw new Error("The LMS does not allow uploads for this assignment.");
    for (const { name, url } of removed) {
      const fields = draftDeleteFields(session, url);
      const answer = fields && await (await lms.post("/repository/draftfiles_ajax.php?action=delete", fields.toString())).json();
      // Moodle answers `false` when the file is gone, so the submission changed after the student looked.
      if (!answer) throw new Error(`${name} could not be replaced. Nothing was submitted.`);
    }

    for (const file of files) {
      const form = new FormData();
      form.append("repo_upload_file", new File([file.bytes], file.name, { type: file.type }));
      for (const [name, value] of draftUploadFields(session, file.name)) form.append(name, value);
      const encoded = new Response(form);
      const response = await lms.post("/repository/repository_ajax.php?action=upload", await encoded.arrayBuffer(),
        encoded.headers.get("content-type") ?? "multipart/form-data");
      const result = await response.json<{ error?: string; event?: string; itemid?: string | number }>();
      if (result.error) throw new Error(result.error);
      if (result.event === "fileexists") throw new Error(`There is already a file called ${file.name}. Nothing was submitted.`);
      session = { ...session, draftItemId: String(result.itemid ?? session.draftItemId) };
    }
  }

  const saved = await lms.post(pathOf(session.formActionUrl), submissionFields(session, session.draftItemId, action.text ? toHtml(action.text) : null).toString());
  if (!isSubmissionSaved(await saved.text())) {
    throw new Error("The LMS did not confirm the submission. Check the assignment before trying again.");
  }
  return "Submitted on the LMS.";
}

export async function removeSubmission(lms: LmsDoor, action: Action<"removeSubmission">): Promise<string> {
  const { html, origin } = await lms.page(assignmentEditPath(action.assignmentId));
  const session = parseAssignmentEditSession(html, action.assignmentId, origin);
  const fields = removeSubmissionFields(session);
  if (!fields) throw new Error("The LMS does not allow removing this submission now.");
  const after = await (await lms.post(pathOf(session.formActionUrl), fields.toString())).text();
  if (!isSubmissionSaved(after) || parseAssignmentDetails(after, action.assignmentId, origin).canRemoveSubmission) {
    throw new Error("The submission is still on the LMS. Check the assignment before trying again.");
  }
  return "The submission was removed.";
}

export async function sendFeedback(lms: LmsDoor, action: Action<"feedback">): Promise<string> {
  await submitFeedbackWithTransport(`${lms.origin}/mod/feedback/view.php?id=${action.feedbackId}`, {
    rating: String(action.rating),
    text: action.text,
  }, {
    get: async (url) => (await lms.page(pathOf(url))).html,
    post: async (url, body) => (await lms.post(pathOf(url), body)).text(),
  });
  return "The feedback was sent.";
}

export async function sendForumReply(lms: LmsDoor, action: Action<"forumReply">): Promise<string> {
  const { html, origin } = await lms.page(`/mod/forum/post.php?reply=${action.postId}`);
  const found = formWith(html, "[name='message[text]']", `${origin}/mod/forum/post.php`);
  if (!found) throw new Error("You cannot reply in this discussion.");
  const { fields, form, path } = found;
  fields.set("subject", getAttr(querySelector(form, "input[name='subject']"), "value") || `Re: ${action.topic}`);
  fields.set("message[text]", toHtml(action.text));
  fields.set("message[format]", "1");
  const button = querySelector(form, "input[type='submit'][name='submitbutton']");
  fields.set("submitbutton", getAttr(button, "value") || "Post to forum");
  await lms.post(path, fields.toString());
  const plain = (text: string) => text.replace(/\s+/g, " ").trim();
  const posts = parseLmsForumPosts((await lms.page(`/mod/forum/discuss.php?d=${action.discussionId}`)).html, origin);
  if (!posts.some(({ body }) => plain(body).includes(plain(action.text)))) {
    throw new Error("The reply is not visible in the discussion. Check there before trying again.");
  }
  return "Your reply was posted.";
}
