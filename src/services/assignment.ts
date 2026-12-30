import { checkSession, tryAutoLogin } from "@/services/auth/lms-auth";
import { getCurrentBaseUrl } from "@/services/api";
import { ASSIGNMENT_STALE_MS } from "@/constants/assignment";
import type {
  AssignmentDetails,
  AssignmentEditSession,
  AssignmentFileDraft,
  AssignmentSubmitResult,
  AssignmentSubmissionPayload,
  AssignmentUploadLocalFile,
  SubmittedFile,
} from "@/types";
import {
  assignmentEditPath,
  draftDeleteFields,
  draftUploadFields,
  hasOnlineText,
  isSubmissionSaved,
  parseAssignmentDetails,
  parseAssignmentEditSession,
  removeSubmissionFields,
  submissionFields,
  submissionFilesProblem,
  validateFileType,
} from "@/utils/assignment-page";
import { getText, parseHtml, querySelector } from "@/utils/html-parser";
import { isLoginHtml, parseAssignmentIdFromMoodleUrl } from "@/utils/moodle-url";
import { clampUploadProgress, getBatchUploadProgress } from "@/utils/upload-progress";
import { api } from "./api";

export const ASSIGNMENT_DETAILS_STALE_MS = ASSIGNMENT_STALE_MS;

const normalizeText = (value: string): string =>
  value.replace(/\s+/g, " ").trim();

const ensureAuthenticatedSession = async (): Promise<boolean> => {
  const hasSession = await checkSession();
  if (hasSession) return true;

  const relogin = await tryAutoLogin();
  return relogin;
};

const toUploadFile = (
  file: AssignmentUploadLocalFile,
): AssignmentUploadLocalFile => {
  const normalizedName = normalizeText(file.name);
  return {
    uri: file.uri,
    name: normalizedName || "submission-file",
    mimeType: file.mimeType ?? "application/octet-stream",
  };
};

const parseJsonData = <T>(value: unknown): T | null => {
  if (value && typeof value === "object") {
    return value as T;
  }
  if (typeof value !== "string") {
    return null;
  }

  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
};

export const parseAssignmentIdFromUrl = (url: string): string | null =>
  parseAssignmentIdFromMoodleUrl(url);

export const fetchAssignmentDetails = async (
  assignmentId: string,
): Promise<AssignmentDetails> => {
  const response = await api.get<string>(
    `/mod/assign/view.php?id=${assignmentId}`,
  );
  const html = response.data;
  if (isLoginHtml(html)) {
    throw new Error("Session expired while fetching assignment details");
  }
  return parseAssignmentDetails(html, assignmentId, getCurrentBaseUrl());
};

export const startAssignmentEditSession = async (
  assignmentId: string,
): Promise<AssignmentEditSession> => {
  // The API interceptor refreshes expired sessions and retries this GET.
  const response = await api.get<string>(assignmentEditPath(assignmentId));
  const html = response.data;
  if (isLoginHtml(html)) {
    throw new Error("Session expired while opening assignment edit page.");
  }
  return parseAssignmentEditSession(html, assignmentId, getCurrentBaseUrl());
};

type RepositoryUploadResponse = {
  error?: string;
  event?: string;
  msg?: string;
  itemid?: string | number;
  file?: string;
  title?: string;
  license?: string;
  author?: string;
};

export const uploadAssignmentDraftFile = async (
  session: AssignmentEditSession,
  localFile: AssignmentUploadLocalFile,
  options?: {
    onProgress?: (fraction: number | null) => void;
    signal?: AbortSignal;
  },
): Promise<AssignmentFileDraft> => {
  if (!session.supportsFileSubmission || !session.draftItemId) {
    throw new Error("Assignment does not support file submissions");
  }
  if (!session.uploadRepositoryId) {
    throw new Error("Upload repository is not available for this assignment");
  }

  const normalizedFile = toUploadFile(localFile);
  const typeValidation = validateFileType(
    normalizedFile.name,
    session.acceptedFileTypes,
  );
  if (!typeValidation.ok) {
    throw new Error(typeValidation.message ?? "File type not allowed");
  }

  const uploadForm = new FormData();
  // React Native FormData accepts a file descriptor object { uri, name, type }.
  // The double-cast satisfies DOM typings that expect a Blob.
  uploadForm.append("repo_upload_file", {
    uri: normalizedFile.uri,
    name: normalizedFile.name,
    type: normalizedFile.mimeType ?? "application/octet-stream",
  } as unknown as Blob);
  for (const [name, value] of draftUploadFields(session, normalizedFile.name)) uploadForm.append(name, value);

  const response = await api.post<RepositoryUploadResponse | string>(
    "/repository/repository_ajax.php?action=upload",
    uploadForm,
    {
      signal: options?.signal,
      headers: {
        "Content-Type": "multipart/form-data",
      },
      onUploadProgress: (event) => {
        const total = event.total ?? null;
        const loaded = event.loaded;
        const fraction =
          total && total > 0 ? clampUploadProgress(loaded / total) : null;
        options?.onProgress?.(fraction);
      },
    },
  );

  const payload = parseJsonData<RepositoryUploadResponse>(response.data);
  if (!payload) {
    throw new Error("Assignment upload returned invalid response");
  }

  if (payload.error || payload.event === "error") {
    throw new Error(payload.error || payload.msg || "Assignment upload failed");
  }

  return {
    itemId: String(payload.itemid ?? session.draftItemId),
    fileName: payload.file || payload.title || normalizedFile.name,
    author: payload.author ?? session.defaultAuthor ?? null,
    license: payload.license ?? session.defaultLicense ?? null,
  };
};

/** Upload into Moodle's temporary draft area without saving the submission form. */
export const uploadAssignmentDraftFiles = async (
  session: AssignmentEditSession,
  files: AssignmentUploadLocalFile[],
  options?: {
    onProgress?: (fraction: number | null) => void;
    signal?: AbortSignal;
  },
): Promise<AssignmentEditSession> => {
  // Validate the entire selection before uploading any file.
  const problem = submissionFilesProblem(session, files);
  if (problem) throw new Error(problem);
  let draftSession = session;
  for (const [index, file] of files.entries()) {
    const draft = await uploadAssignmentDraftFile(draftSession, file, {
      signal: options?.signal,
      onProgress: (fraction) =>
        options?.onProgress?.(
          getBatchUploadProgress(index, files.length, fraction),
        ),
    });
    draftSession = { ...draftSession, draftItemId: draft.itemId };
    options?.onProgress?.((index + 1) / files.length);
  }
  return draftSession;
};

export const submitAssignment = async (
  session: AssignmentEditSession,
  payload: AssignmentSubmissionPayload,
  options?: { onProgress?: (fraction: number | null) => void },
): Promise<AssignmentSubmitResult> => {
  const sessionOk = await ensureAuthenticatedSession();
  if (!sessionOk) {
    return {
      success: false,
      reason: "auth",
      message: "Could not refresh LMS session. Please re-login.",
    };
  }

  if (payload.assignmentId !== session.assignmentId) {
    return {
      success: false,
      reason: "validation",
      message: "Assignment mismatch while submitting",
    };
  }

  const files = payload.files ?? [];
  let draftItemIdToSubmit = session.draftItemId;
  if (files.length > 0) {
    if (!session.supportsFileSubmission || !session.draftItemId) {
      return {
        success: false,
        reason: "validation",
        message: "This assignment does not accept file submissions",
      };
    }

    try {
      const draftSession = await uploadAssignmentDraftFiles(
        session,
        files,
        options,
      );
      draftItemIdToSubmit = draftSession.draftItemId;
    } catch (error) {
      return {
        success: false,
        reason: "server",
        message:
          error instanceof Error ? error.message : "Failed to upload file",
      };
    }
  }

  const requestParams = submissionFields(session, draftItemIdToSubmit, payload.onlineTextHtml);

  try {
    const response = await api.post<string>(
      session.formActionUrl,
      requestParams.toString(),
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      },
    );

    if (isLoginHtml(response.data)) {
      return {
        success: false,
        reason: "auth",
        message: "Session expired while submitting. Please re-login.",
      };
    }

    if (!isSubmissionSaved(response.data)) {
      return {
        success: false,
        reason: "server",
        message: "Moodle did not confirm submission save",
      };
    }

    return {
      success: true,
      message: "Submission saved successfully",
      submittedAt: Date.now(),
    };
  } catch (error) {
    return {
      success: false,
      reason: "network",
      message: error instanceof Error ? error.message : "Submission failed",
    };
  }
};

const formHeaders = { "Content-Type": "application/x-www-form-urlencoded" };

/**
 * Remove one submitted file, or the whole submission when `file` is null.
 * Returns the assignment as the LMS shows it afterwards.
 */
export const removeFromSubmission = async (
  session: AssignmentEditSession,
  file: SubmittedFile | null,
): Promise<AssignmentDetails> => {
  if (file) {
    const fields = draftDeleteFields(session, file.url);
    if (!fields) throw new Error("This file can only be removed on the LMS");
    const response = await api.post<unknown>(
      "/repository/draftfiles_ajax.php?action=delete",
      fields.toString(),
      { headers: formHeaders },
    );
    // Moodle answers `false` when the draft has no such file. Stop here, because
    // the submission was changed elsewhere and may hold something newer.
    if (parseJsonData<{ filepath?: string }>(response.data)?.filepath === undefined) {
      throw new Error("This file is no longer in your submission. Refresh and try again.");
    }
  }

  // Moodle refuses to save an empty submission, so the last file takes the submission with it.
  const removesAll =
    !file || (session.draftFileCount === 1 && !hasOnlineText(session.onlineTextDraftHtml));
  const fields = removesAll
    ? removeSubmissionFields(session)
    : submissionFields(session, session.draftItemId);
  if (!fields) throw new Error("This submission can only be removed on the LMS");

  const response = await api.post<string>(session.formActionUrl, fields.toString(), { headers: formHeaders });
  if (isLoginHtml(response.data)) throw new Error("Session expired. Please try again.");
  const details = parseAssignmentDetails(response.data, session.assignmentId, getCurrentBaseUrl());
  const removed = removesAll
    ? !details.canRemoveSubmission
    : !details.submittedFiles?.some(({ url }) => url.split("#")[0] === file.url.split("#")[0]);
  if (!isSubmissionSaved(response.data) || !removed) {
    throw new Error("The LMS did not remove it. Refresh and check before trying again.");
  }
  return details;
};

export const fetchAssignmentDetailsWithSession = async (
  assignmentId: string,
): Promise<AssignmentDetails> => {
  // Render the view page immediately; the store loads edit metadata separately.
  return fetchAssignmentDetails(assignmentId);
};

/** Course crumbs often contain only CSS311; resolve the full heading separately. */
export const fetchAssignmentCourseName = async (
  courseId: string,
): Promise<string> => {
  const response = await api.get<string>(
    `/course/view.php?id=${encodeURIComponent(courseId)}`,
  );
  if (isLoginHtml(response.data))
    throw new Error("Session expired while fetching course name");
  return normalizeText(getText(querySelector(parseHtml(response.data), "h1")));
};
