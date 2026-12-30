import type { AssignmentDetails, AssignmentEditSession } from "@/types";
import { parseMoodleDateString } from "@/utils/date-format";
import { getAttr, getText, parseHtml, querySelector, querySelectorAll } from "@/utils/html-parser";
import { getQueryParamValue } from "@/utils/moodle-url";
import { getOuterHTML, nextElementSibling } from "domutils";
import type { Document, Element } from "domhandler";

// Reads Moodle's assignment pages. The app and the MCP server both use it, so it never makes a request.

type FileManagerRepository = {
  id?: string | number;
  type?: string;
};

type FileManagerInitConfig = {
  itemid?: string | number;
  filecount?: string | number;
  maxbytes?: string | number;
  maxfiles?: string | number;
  areamaxbytes?: string | number;
  client_id?: string;
  context?: { id?: string | number };
  author?: string;
  defaultlicense?: string;
  accepted_types?: string[];
  filepicker?: {
    repositories?: Record<string, FileManagerRepository>;
    accepted_types?: string[];
    defaultlicense?: string;
    author?: string;
  };
};

type AssignmentDateKey = "opened" | "due" | "cutoff" | "allow submissions from";

const normalizeText = (value: string): string =>
  value.replace(/\s+/g, " ").trim();

/**
 * A replaced file keeps its link, so its upload time goes in the fragment. Saved
 * copies are found by the whole link, and the fragment is never sent to the LMS.
 */
const versionedFileUrl = (link: Element, url: string): string => {
  const time = link.parent && nextElementSibling(link.parent);
  if (!time || !getAttr(time, "class")?.includes("fileuploadsubmissiontime")) return url;
  return `${url}#${encodeURIComponent(normalizeText(getText(time)))}`;
};

const toAbsoluteLmsUrl = (url: string, baseUrl: string): string => {
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  if (url.startsWith("//")) return `https:${url}`;
  if (url.startsWith("/")) return `${baseUrl}${url}`;
  return `${baseUrl}/${url.replace(/^\.?\//, "")}`;
};

const parseTimestamp = (value: string | null): number | null => {
  if (!value) return null;

  const text = normalizeText(value).replace(/\s*\([^)]*\)\s*$/u, "");
  const moodle = parseMoodleDateString(text);
  if (moodle !== null) return moodle;

  // Without a timezone, Date.parse would use the clock of the device or the Worker.
  if (!/T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(text)) return null;
  const parsed = Date.parse(text);
  return Number.isNaN(parsed) ? null : parsed;
};

const parseTimestampFromDateText = (value: string | null): number | null => {
  if (!value) return null;

  const direct = parseTimestamp(value);
  if (direct) return direct;

  const separatorIndex = value.indexOf(":");
  if (separatorIndex <= 0) return null;

  return parseTimestamp(value.slice(separatorIndex + 1));
};

const parseUnixTimestamp = (
  value: string | null,
  options?: { seconds?: boolean },
): number | null => {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return options?.seconds ? parsed * 1000 : parsed;
};

const resolveAssignmentDateKey = (rawKey: string): AssignmentDateKey | null => {
  const normalizedKey = normalizeText(rawKey)
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/-/g, " ");

  if (
    normalizedKey.startsWith("opened") ||
    normalizedKey.startsWith("opening time")
  ) {
    return "opened";
  }
  if (normalizedKey.startsWith("due") || normalizedKey.startsWith("due date")) {
    return "due";
  }
  if (
    normalizedKey.startsWith("cut off") ||
    normalizedKey.startsWith("cutoff")
  ) {
    return "cutoff";
  }
  if (normalizedKey.startsWith("allow submissions from")) {
    return "allow submissions from";
  }

  return null;
};

const parseNumberValue = (
  value: string | number | null | undefined,
): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number.parseInt(value, 10);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
};

const extractJsonObjectAfterMarker = (
  input: string,
  marker: string,
): string | null => {
  const markerIndex = input.indexOf(marker);
  if (markerIndex === -1) return null;

  const start = input.indexOf("{", markerIndex + marker.length);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = start; index < input.length; index += 1) {
    const char = input[index];

    if (inString) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (char === "\\") {
        escaped = true;
        continue;
      }
      if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      continue;
    }

    if (char === "{") {
      depth += 1;
      continue;
    }

    if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return input.slice(start, index + 1);
      }
    }
  }

  return null;
};

const parseFileManagerConfig = (html: string): FileManagerInitConfig | null => {
  const marker = "M.form_filemanager.init(Y, ";
  const jsonText = extractJsonObjectAfterMarker(html, marker);
  if (!jsonText) return null;

  try {
    return JSON.parse(jsonText) as FileManagerInitConfig;
  } catch {
    return null;
  }
};

const getUploadRepositoryId = (
  config: FileManagerInitConfig | null,
): string | null => {
  if (!config?.filepicker?.repositories) return null;

  for (const [repoKey, repo] of Object.entries(
    config.filepicker.repositories,
  )) {
    if (repo.type !== "upload") continue;
    const rawId = repo.id ?? repoKey;
    return String(rawId);
  }

  return null;
};

const getAcceptedFileTypes = (
  config: FileManagerInitConfig | null,
): string[] => {
  const raw =
    config?.filepicker?.accepted_types ?? config?.accepted_types ?? [];

  const normalized = raw
    .map((type) => normalizeText(String(type).toLowerCase()))
    .filter((type) => type.length > 0);

  return Array.from(new Set(normalized));
};

const getTableRowLabelAndValue = (
  row: Element,
): { label: string; value: string; valueCell: Element | null } | null => {
  const headerCell = querySelector(row, "th");
  const valueCellFromHeader = querySelector(row, "td");

  if (headerCell && valueCellFromHeader) {
    const label = normalizeText(getText(headerCell));
    const value = normalizeText(getText(valueCellFromHeader));
    if (!label || !value) return null;
    return { label, value, valueCell: valueCellFromHeader };
  }

  const cells = querySelectorAll(row, "td");
  if (cells.length < 2) return null;

  const label = normalizeText(getText(cells[0] ?? null));
  const valueCell = cells[cells.length - 1] ?? null;
  const value = normalizeText(getText(valueCell));
  if (!label || !value) return null;

  return { label, value, valueCell };
};

const parseTimestampFromCell = (
  valueCell: Element | null,
  fallbackText: string,
): number | null => {
  const fromDataTimestampNode = valueCell
    ? querySelector(valueCell, "[data-timestamp]")
    : null;
  const fromDataTimestamp = parseUnixTimestamp(
    getAttr(fromDataTimestampNode, "data-timestamp"),
    { seconds: true },
  );
  if (fromDataTimestamp) return fromDataTimestamp;

  const fromDataTimeNode = valueCell
    ? querySelector(valueCell, "[data-time]")
    : null;
  const fromDataTime = parseUnixTimestamp(
    getAttr(fromDataTimeNode, "data-time"),
  );
  if (fromDataTime) return fromDataTime;

  const datetimeNode = valueCell
    ? querySelector(valueCell, "time[datetime]")
    : null;
  const datetimeAttr = getAttr(datetimeNode, "datetime");
  const fromDatetime = parseTimestamp(datetimeAttr);
  if (fromDatetime) return fromDatetime;

  return parseTimestampFromDateText(fallbackText);
};

const parseSubmissionStatusRows = (root: Element): Record<string, string> => {
  const rows = querySelectorAll(root, "tr");
  const map: Record<string, string> = {};

  for (const row of rows) {
    const pair = getTableRowLabelAndValue(row);
    if (!pair) continue;
    map[pair.label.toLowerCase()] = pair.value;
  }

  return map;
};

const parseActivityDates = (
  root: Document | Element,
): Partial<Record<AssignmentDateKey, number>> => {
  const values: Partial<Record<AssignmentDateKey, number>> = {};
  const rows = querySelectorAll(root, "[data-region='activity-dates'] div");

  for (const row of rows) {
    const text = normalizeText(getText(row));
    if (!text.includes(":")) continue;

    const separatorIndex = text.indexOf(":");
    const rawKey = normalizeText(text.slice(0, separatorIndex));
    const rawValue = normalizeText(text.slice(separatorIndex + 1));

    const key = resolveAssignmentDateKey(rawKey);
    if (!key) continue;

    const timestamp = parseTimestampFromDateText(rawValue);
    if (!timestamp) continue;

    values[key] = timestamp;
  }

  return values;
};

const parseActivityDatesFromStatusTables = (
  root: Document | Element,
): Partial<Record<AssignmentDateKey, number>> => {
  const values: Partial<Record<AssignmentDateKey, number>> = {};
  const rows = querySelectorAll(
    root,
    ".submissionstatustable tr, table.generaltable tr",
  );

  for (const row of rows) {
    const pair = getTableRowLabelAndValue(row);
    if (!pair) continue;

    const key = resolveAssignmentDateKey(pair.label);
    if (!key) continue;

    const timestamp = parseTimestampFromCell(pair.valueCell, pair.value);
    if (!timestamp) continue;

    values[key] = timestamp;
  }

  return values;
};

const extractCourseCrumb = (
  doc: Document | Element,
): { courseId: string | null; courseName: string } => {
  const crumbs = querySelectorAll(doc, "nav[aria-label='Navigation bar'] li");
  if (crumbs.length === 0) {
    return { courseId: null, courseName: "Course" };
  }

  for (const crumb of crumbs) {
    const anchor = querySelector(crumb, "a[href*='/course/view.php']");
    if (!anchor) continue;

    const href = getAttr(anchor, "href") ?? "";
    const courseId = getQueryParamValue(href, "id");
    if (!courseId) continue;

    const courseName = normalizeText(getText(crumb)) || "Course";
    return { courseId, courseName };
  }

  return { courseId: null, courseName: "Course" };
};

const extractDescription = (
  doc: Document | Element,
): { html: string | null; text: string | null } => {
  const descriptionNode =
    querySelector(doc, ".activity-description #intro .no-overflow") ??
    querySelector(doc, ".activity-description #intro") ??
    querySelector(doc, "#intro .no-overflow") ??
    querySelector(doc, "#intro");

  if (!descriptionNode) {
    return { html: null, text: null };
  }

  const html = getOuterHTML(descriptionNode);
  const text = normalizeText(getText(descriptionNode));

  return {
    html: html || null,
    text: text || null,
  };
};

const extractEditUrlFromDetails = (
  doc: Document | Element,
  assignmentId: string,
  baseUrl: string,
): string | null => {
  const forms = querySelectorAll(doc, "form[action*='/mod/assign/view.php']");
  for (const form of forms) {
    const actionInput = querySelector(form, "input[name='action']");
    const actionValue = getAttr(actionInput, "value");
    if (actionValue !== "editsubmission") continue;

    const formAction = getAttr(form, "action");
    if (!formAction) continue;

    const idInput = querySelector(form, "input[name='id']");
    const formId = getAttr(idInput, "value") ?? assignmentId;
    return toAbsoluteLmsUrl(`${formAction}?id=${formId}&action=editsubmission`, baseUrl);
  }

  const editAnchor = querySelector(doc, "a[href*='action=editsubmission']");
  const href = getAttr(editAnchor, "href");
  return href ? toAbsoluteLmsUrl(href, baseUrl) : null;
};

const getFileExtension = (name: string): string => {
  const match = name.toLowerCase().match(/(\.[a-z0-9]+)$/);
  return match?.[1] ?? "";
};

export const validateFileType = (
  fileName: string,
  acceptedTypes: string[],
): { ok: boolean; message?: string } => {
  if (acceptedTypes.length === 0) return { ok: true };
  if (acceptedTypes.includes("*")) return { ok: true };
  if (acceptedTypes.includes("document")) return { ok: true };

  const extension = getFileExtension(fileName);
  if (!extension) {
    return {
      ok: false,
      message: "File extension is required for assignment upload",
    };
  }

  if (!acceptedTypes.includes(extension)) {
    return {
      ok: false,
      message: `File type ${extension} is not allowed`,
    };
  }

  return { ok: true };
};

const resolveOnlineTextFieldName = (form: Element): string | null => {
  const preferredField = querySelector(
    form,
    "textarea[name*='onlinetext'][name$='[text]']",
  );
  const preferredName = getAttr(preferredField, "name");
  if (preferredName) return preferredName;

  const fallbackField = querySelector(form, "textarea[name$='[text]']");
  return getAttr(fallbackField, "name");
};

const getFieldValue = (field: Element | null): string => {
  if (!field) return "";
  if (field.name === "textarea") {
    return getText(field);
  }
  return getAttr(field, "value") ?? "";
};

/** Read `/mod/assign/view.php?id=…`. */
export const parseAssignmentDetails = (
  html: string,
  assignmentId: string,
  baseUrl: string,
): AssignmentDetails => {
  const doc = parseHtml(html);

  const { courseId, courseName } = extractCourseCrumb(doc);
  const assignmentName =
    normalizeText(getText(querySelector(doc, "h1"))) ||
    `Assignment ${assignmentId}`;
  const description = extractDescription(doc);
  // Extract resource links inside assignment description
  const resourceLinks = querySelectorAll(doc, ".activity-description a[href]");

  const resources = resourceLinks
    .map((link, index) => {
      const href = getAttr(link, "href");
      if (!href) return null;

      return {
        id: `resource-${index + 1}`,
        name: normalizeText(getText(link)) || `File ${index + 1}`,
        url: toAbsoluteLmsUrl(href, baseUrl),
      };
    })
    .filter((item): item is { id: string; name: string; url: string } =>
      Boolean(item),
    );
  for (const image of querySelectorAll(
    doc,
    ".activity-description img[src*='pluginfile.php']",
  )) {
    const src = getAttr(image, "src");
    if (!src) continue;
    const url = toAbsoluteLmsUrl(src, baseUrl);
    if (resources.some((item) => item.url === url)) continue;
    resources.push({
      id: `inline-image-${resources.length + 1}`,
      name:
        getAttr(image, "alt")?.trim() ||
        decodeURIComponent(new URL(url).pathname.split("/").pop() || "Image"),
      url,
    });
  }
  const dates = {
    ...parseActivityDatesFromStatusTables(doc),
    ...parseActivityDates(doc),
  };

  const statusTableRoot =
    querySelector(doc, ".submissionstatustable") ??
    querySelector(doc, "table.generaltable");
  const statusRows = statusTableRoot
    ? parseSubmissionStatusRows(statusTableRoot)
    : {};

  const editSubmissionUrl = extractEditUrlFromDetails(doc, assignmentId, baseUrl);
  const canEditSubmission = Boolean(editSubmissionUrl);

  return {
    assignmentId,
    courseId,
    courseName,
    assignmentName,
    openedAt: dates.opened ?? null,
    dueAt: dates.due ?? null,
    cutoffAt: dates.cutoff ?? null,
    allowSubmissionsFrom: dates["allow submissions from"] ?? null,
    descriptionHtml: description.html,
    descriptionText: description.text,
    resources,
    submittedFiles: querySelectorAll(
      doc,
      '.submissionstatustable a[href*="/assignsubmission_file/"], .submissionstatustable .fileuploadsubmission a[href]',
    ).flatMap((link, index) => {
      const href = getAttr(link, "href");
      return href
        ? [
            {
              id: `submitted-${index}`,
              name: normalizeText(getText(link)) || "Submitted file",
              url: versionedFileUrl(link, toAbsoluteLmsUrl(href, baseUrl)),
            },
          ]
        : [];
    }),
    submissionStatusText: statusRows["submission status"] ?? null,
    gradingStatusText: statusRows["grading status"] ?? null,
    timeRemainingText: statusRows["time remaining"] ?? null,
    maxFiles: null,
    maxBytes: null,
    acceptedFileTypes: [],
    supportsFileSubmission: false,
    supportsOnlineTextSubmission: false,
    canEditSubmission,
    editSubmissionUrl,
    canRemoveSubmission: Boolean(
      querySelector(doc, "input[name='action'][value='removesubmissionconfirm']") ??
      querySelector(doc, "a[href*='action=removesubmissionconfirm']"),
    ),
    fetchedAt: Date.now(),
  };
};

export const assignmentEditPath = (assignmentId: string): string =>
  `/mod/assign/view.php?id=${assignmentId}&action=editsubmission`;

/** Read the form behind "Add submission". */
export const parseAssignmentEditSession = (
  html: string,
  assignmentId: string,
  baseUrl: string,
): AssignmentEditSession => {
  const editUrl = assignmentEditPath(assignmentId);
  const doc = parseHtml(html);

  const { courseId } = extractCourseCrumb(doc);

  const forms = querySelectorAll(
    doc,
    "form[action*='/mod/assign/view.php'][method='post']",
  );
  const form =
    forms.find((candidate) => {
      const actionInput = querySelector(candidate, "input[name='action']");
      return getAttr(actionInput, "value") === "savesubmission";
    }) ??
    forms[0] ??
    null;

  if (!form) {
    throw new Error("Could not find assignment submission form");
  }

  const hiddenFields: Record<string, string> = {};
  const hiddenInputs = querySelectorAll(form, "input[type='hidden'][name]");
  for (const input of hiddenInputs) {
    const name = getAttr(input, "name");
    if (!name) continue;
    hiddenFields[name] = getAttr(input, "value") ?? "";
  }

  const sesskey = hiddenFields.sesskey;
  if (!sesskey) {
    throw new Error("Missing sesskey in assignment edit form");
  }

  const fileManagerConfig = parseFileManagerConfig(html);
  const acceptedFileTypes = getAcceptedFileTypes(fileManagerConfig);
  const uploadRepositoryId = getUploadRepositoryId(fileManagerConfig);
  const formAction = getAttr(form, "action") ?? "/mod/assign/view.php";

  const onlineTextFieldName = resolveOnlineTextFieldName(form);
  const onlineTextField = onlineTextFieldName
    ? querySelector(form, `[name="${onlineTextFieldName}"]`)
    : null;

  return {
    assignmentId,
    courseId,
    editUrl: toAbsoluteLmsUrl(editUrl, baseUrl),
    formActionUrl: toAbsoluteLmsUrl(formAction, baseUrl),
    sesskey,
    userId: hiddenFields.userid ?? null,
    draftItemId:
      hiddenFields.files_filemanager ??
      (fileManagerConfig?.itemid !== undefined
        ? String(fileManagerConfig.itemid)
        : null),
    draftFileCount: parseNumberValue(fileManagerConfig?.filecount),
    hiddenFields,
    supportsFileSubmission: Boolean(hiddenFields.files_filemanager),
    supportsOnlineTextSubmission: Boolean(onlineTextFieldName),
    onlineTextDraftHtml: onlineTextField
      ? getFieldValue(onlineTextField)
      : null,
    onlineTextFieldName,
    acceptedFileTypes,
    maxFiles: parseNumberValue(fileManagerConfig?.maxfiles),
    maxBytes: parseNumberValue(fileManagerConfig?.maxbytes),
    uploadRepositoryId,
    fileManagerClientId: fileManagerConfig?.client_id ?? null,
    fileManagerContextId:
      fileManagerConfig?.context?.id !== undefined
        ? String(fileManagerConfig.context.id)
        : null,
    fileManagerEnv: "filemanager",
    defaultAuthor:
      fileManagerConfig?.filepicker?.author ??
      fileManagerConfig?.author ??
      null,
    defaultLicense:
      fileManagerConfig?.filepicker?.defaultlicense ??
      fileManagerConfig?.defaultlicense ??
      null,
    fetchedAt: Date.now(),
  };
};

/** The fields Moodle's file picker sends beside an uploaded file. */
export const draftUploadFields = (session: AssignmentEditSession, fileName: string): [string, string][] => {
  const fields: [string, string][] = [
    ["title", fileName],
    ["author", session.defaultAuthor ?? "Bunkialo"],
    ["license", session.defaultLicense ?? "unknown"],
    ...session.acceptedFileTypes.map((type): [string, string] => ["accepted_types[]", type]),
    ["repo_id", session.uploadRepositoryId ?? ""],
    ["p", ""],
    ["page", ""],
    ["env", session.fileManagerEnv],
    ["sesskey", session.sesskey],
    ["itemid", session.draftItemId ?? ""],
    ["maxbytes", String(session.maxBytes ?? -1)],
    ["areamaxbytes", "-1"],
    ["savepath", "/"],
  ];
  if (session.fileManagerClientId) fields.push(["client_id", session.fileManagerClientId]);
  if (session.fileManagerContextId) fields.push(["ctx_id", session.fileManagerContextId]);
  return fields;
};

/** Why these files cannot be handed in, or null. */
export const submissionFilesProblem = (
  session: AssignmentEditSession,
  files: { name: string; size?: number | null }[],
): string | null => {
  if (!session.supportsFileSubmission || !session.draftItemId) return "This assignment does not accept file submissions";
  if (session.maxFiles !== null && session.maxFiles >= 0 && files.length > session.maxFiles) {
    return `Maximum ${session.maxFiles} file(s) allowed`;
  }
  for (const file of files) {
    const type = validateFileType(file.name, session.acceptedFileTypes);
    if (!type.ok) return type.message ?? "File type not allowed";
    if (session.maxBytes !== null && session.maxBytes > 0 && file.size != null && file.size > session.maxBytes) {
      return `${file.name} exceeds the assignment's file size limit`;
    }
  }
  return null;
};

/** The whole form, ready to post to `session.formActionUrl`. */
export const submissionFields = (
  session: AssignmentEditSession,
  draftItemIdToSubmit: string | null,
  onlineTextHtml?: string | null,
): URLSearchParams => {
  const requestParams = new URLSearchParams();
  for (const [name, value] of Object.entries(session.hiddenFields)) {
    requestParams.set(name, value);
  }

  if (session.supportsFileSubmission && draftItemIdToSubmit) {
    requestParams.set("files_filemanager", draftItemIdToSubmit);
  }

  if (session.supportsOnlineTextSubmission && session.onlineTextFieldName) {
    const onlineText =
      onlineTextHtml ?? session.onlineTextDraftHtml ?? "";
    requestParams.set(session.onlineTextFieldName, onlineText);

    const textFieldMatch = session.onlineTextFieldName.match(/^(.*)\[text\]$/);
    if (textFieldMatch?.[1]) {
      const base = textFieldMatch[1];
      if (!requestParams.has(`${base}[format]`)) {
        requestParams.set(`${base}[format]`, "1");
      }
      if (!requestParams.has(`${base}[itemid]`)) {
        requestParams.set(`${base}[itemid]`, draftItemIdToSubmit ?? "0");
      }
    }
  }
  return requestParams;
};

/** Where a submitted file sits in the submission, read from its address. */
const submittedFilePlace = (url: string): { filename: string; filepath: string } | null => {
  const path = new URL(url).pathname.split("/submission_files/")[1];
  if (!path) return null;
  const [, ...folders] = path.split("/").map(decodeURIComponent);
  const filename = folders.pop();
  return filename ? { filename, filepath: folders.length ? `/${folders.join("/")}/` : "/" } : null;
};

/** Takes a file out of the draft copy. The submission itself changes only once the form is saved. */
export const draftDeleteFields = (session: AssignmentEditSession, fileUrl: string): URLSearchParams | null => {
  const place = submittedFilePlace(fileUrl);
  if (!place || !session.draftItemId) return null;
  return new URLSearchParams({ ...place, itemid: session.draftItemId, sesskey: session.sesskey });
};

/** Whether text would still be submitted once the last file is gone. */
export const hasOnlineText = (html: string | null | undefined): boolean =>
  /<(img|video|audio)\b/i.test(html ?? "") || Boolean(normalizeText(getText(querySelector(parseHtml(`<div>${html ?? ""}</div>`), "div"))));

export const removeSubmissionFields = (session: AssignmentEditSession): URLSearchParams | null =>
  session.userId
    ? new URLSearchParams({
        id: session.assignmentId, action: "removesubmission", userid: session.userId, sesskey: session.sesskey,
      })
    : null;

export const isSubmissionSaved = (html: string): boolean =>
  Boolean(querySelector(parseHtml(html), ".submissionstatustable"));
