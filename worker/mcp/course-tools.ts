import { z } from "zod";
import { collectFeedbackLinks, getFeedbackState, getFeedbackTitle } from "../../src/services/feedback-form";
import { parseAssignmentDetails } from "../../src/utils/assignment-page";
import { parseCoursePage, parseEmbeddedFile } from "../../src/utils/course-page";
import { parseCourseGrades } from "../../src/utils/grade-page";
import { parseLmsDiscussions, parseLmsForumPosts } from "../../src/utils/lms-forum";
import { toBase64 } from "./base64";
import { CARD } from "./confirm-card";
import { documentText, fileType, isDocument } from "./document-text";
import { answer, lean, numericId, SENDS, tell, type ToolContext } from "./tool-kit";
import { inTurns } from "./turns";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** Files handed over as they are become a third larger, and assistants refuse big ones. */
const MAX_RAW_BYTES = 3 * 1024 * 1024;
const PART_CHARS = 60_000;
const MAX_FORUMS = 5;
/** One look_up may ask for many files, and the server has 128 MB of memory. So few are open at once. */
const FILES_AT_ONCE = 3;
/** Letters of file content one call holds until it answers. A picture is copied a few times on its way out. */
const MAX_HELD = 12 * 1024 * 1024;

type OpenedFile = { error: string } | { mimeType: string; text: string } | { data: string; mimeType: string };

export function addCourseTools({ ai, askStudent, reads, server, student }: ToolContext): void {
  const inTurn = inTurns(FILES_AT_ONCE);
  let held = 0;
  const openFile = async (url: string): Promise<OpenedFile> => {
    // The student's own LMS answers whichever host the link names, and it refuses other paths.
    const open = (link: string) => {
      const { pathname, search } = new URL(link);
      return student.file(`${pathname}${search}`, MAX_FILE_BYTES);
    };
    let file = await open(url);
    if (file.bytes && file.type.includes("text/html") && new URL(url).pathname.startsWith("/mod/resource/")) {
      const inside = parseEmbeddedFile(new TextDecoder().decode(file.bytes), new URL(url).origin);
      if (inside) file = await open(inside);
    }
    const { bytes } = file;
    if (!bytes) return { error: "This file is larger than 10 MB. Give the student the link." };
    const mimeType = fileType(file.type, file.name);
    const isText = mimeType.startsWith("text/") || mimeType.includes("json");
    const text = isText ? new TextDecoder().decode(bytes) : isDocument(mimeType) ? await documentText(ai, bytes, mimeType) : null;
    if (!text && bytes.byteLength > MAX_RAW_BYTES) return { error: "This file has no text to read and is too large to hand over. Give the student the link." };
    const size = text ? text.length : Math.ceil(bytes.byteLength / 3) * 4;
    if (held && held + size > MAX_HELD) return { error: "The files in this call are too large together. Ask for this one again in a call of its own." };
    held += size;
    return text ? { mimeType, text } : { data: toBase64(new Uint8Array(bytes)), mimeType };
  };
  /** The files of this one call, so several parts of a file open it once. */
  const opened = new Map<string, Promise<OpenedFile>>();

  reads("read_file", {
    description: "Read one LMS file from a link returned by another tool. PDF, Word, Excel and PowerPoint files come back as text. Long ones come in parts: pass next_from as from to go on.",
    inputSchema: z.object({ from: z.number().int().min(0).optional(), url: z.url() }),
  }, async ({ from = 0, url }) => {
    const opening = opened.get(url) ?? inTurn(() => openFile(url));
    opened.set(url, opening);
    const file = await opening;
    if ("error" in file) return tell({ error: file.error, url });
    if ("text" in file) {
      const { mimeType, text } = file;
      const end = from + PART_CHARS;
      return tell({ next_from: end < text.length ? end : null, total_characters: text.length, type: mimeType, text: text.slice(from, end) });
    }
    const { data, mimeType } = file;
    return {
      content: [mimeType.startsWith("image/")
        ? { data, mimeType, type: "image" as const }
        : { resource: { blob: data, mimeType, uri: url }, type: "resource" as const }],
    };
  });

  reads("get_grades", {
    description: "The student's marks and the teacher's comments in one LMS course.",
    inputSchema: z.object({ course_id: numericId }),
  }, async ({ course_id }) => {
    const { html } = await student.page(`/grade/report/user/index.php?id=${course_id}`);
    return tell({ grades: parseCourseGrades(html) });
  });

  reads("get_announcements", {
    description: "Course announcements and forum discussions. Pass course_id for the list, then a discussion_id for its posts and files.",
    inputSchema: z.object({ course_id: numericId.optional(), discussion_id: numericId.optional() }),
  }, async ({ course_id, discussion_id }) => {
    if (discussion_id) {
      const { html, origin } = await student.page(`/mod/forum/discuss.php?d=${discussion_id}`);
      return tell({
        posts: parseLmsForumPosts(html, origin).map(({ attachments, author, body, date, id, title }) => ({
          at: date, author, files: attachments.map(({ name, url }) => ({ name, url })), post_id: id.replace(/^p(?=\d)/, ""), text: body, title,
        })),
      });
    }
    if (!course_id) return tell({ error: "Pass a course_id or a discussion_id." });
    const { html, origin } = await student.page(`/course/view.php?id=${course_id}`);
    const forums = parseCoursePage(html, course_id, origin).sections.flatMap(({ items }) => items)
      .filter(({ cmid, moduleType }) => cmid && moduleType === "forum").slice(0, MAX_FORUMS);
    return tell({
      forums: await Promise.all(forums.map(async ({ cmid, title }) => ({
        discussions: parseLmsDiscussions((await student.page(`/mod/forum/view.php?id=${cmid}`)).html, origin)
          .slice(0, 20).map(({ id, title: topic }) => ({ discussion_id: id, topic })),
        name: title,
      }))),
    });
  });

  server.registerTool("reply_in_discussion", {
    _meta: CARD,
    annotations: SENDS,
    description: "Prepare a reply in a course discussion for the student to approve. Everyone in the course can read it.",
    inputSchema: lean(z.object({
      discussion_id: numericId,
      post_id: numericId.optional().describe("The post to answer. The first one by default."),
      text: z.string().min(1).max(20_000),
    })),
  }, async ({ discussion_id, post_id, text }) => {
    const { html, origin } = await student.page(`/mod/forum/discuss.php?d=${discussion_id}`);
    const posts = parseLmsForumPosts(html, origin).map((post) => ({ ...post, id: post.id.replace(/^p(?=\d)/, "") }));
    const post = post_id ? posts.find(({ id }) => id === post_id) : posts[0];
    if (!post || !/^\d+$/.test(post.id)) return answer({ error: "That post is not in this discussion." });
    return askStudent({
      author: post.author, discussionId: discussion_id, kind: "forumReply", postId: post.id, quote: post.body.slice(0, 300), text: text.trim(),
      topic: posts[0].title,
    });
  });

  reads("get_course_feedback", {
    description: "The feedback forms of an LMS course and whether the student has filled them in.",
    inputSchema: z.object({ course_id: numericId }),
  }, async ({ course_id }) => {
    const { html, origin } = await student.page(`/course/view.php?id=${course_id}`);
    const ids = collectFeedbackLinks(html, origin).flatMap((url) => new URL(url).searchParams.get("id") ?? []).slice(0, 10);
    return tell({
      forms: await Promise.all(ids.map(async (id) => {
        const { html: view } = await student.page(`/mod/feedback/view.php?id=${id}`);
        return { feedback_id: id, name: getFeedbackTitle(view), state: getFeedbackState(view) };
      })),
    });
  });

  server.registerTool("submit_course_feedback", {
    _meta: CARD,
    annotations: SENDS,
    description: "Prepare answers to a course feedback form for the student to approve. One rating fills every rating question and one text fills every text question. Ask the student for both.",
    inputSchema: lean(z.object({ feedback_id: numericId, rating: z.number().int().min(0).max(5), text: z.string().max(2000).optional() })),
  }, async ({ feedback_id, rating, text }) => {
    const { html } = await student.page(`/mod/feedback/view.php?id=${feedback_id}`);
    const state = getFeedbackState(html);
    if (state !== "pending") return answer({ error: state === "done" ? "This feedback was already given." : "This feedback is not open." });
    return askStudent({ feedbackId: feedback_id, kind: "feedback", rating, text: text?.trim() ?? "", title: getFeedbackTitle(html) });
  });

  server.registerTool("remove_submission", {
    _meta: CARD,
    annotations: SENDS,
    description: "Prepare taking back everything handed in for an assignment, for the student to approve. To swap a file, use submit_assignment with replace instead.",
    inputSchema: lean(z.object({ assignment_id: numericId })),
  }, async ({ assignment_id }) => {
    const { html, origin } = await student.page(`/mod/assign/view.php?id=${assignment_id}`);
    const details = parseAssignmentDetails(html, assignment_id, origin);
    if (!details.canRemoveSubmission) return answer({ error: "There is no submission the LMS allows removing now." });
    const files = details.submittedFiles?.map(({ name }) => name) ?? [];
    return askStudent({ assignmentId: assignment_id, course: details.courseName, files, kind: "removeSubmission", name: details.assignmentName });
  });
}
