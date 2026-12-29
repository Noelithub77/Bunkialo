import type {
  LmsCourseResourcesTree,
  LmsResourceFileNode,
  LmsResourceItemNode,
  LmsResourceModuleType,
  LmsResourceSectionNode,
} from "@/types";
import { getAttr, getText, parseHtml, querySelector, querySelectorAll } from "@/utils/html-parser";
import type { Element } from "domhandler";

// Reads Moodle's course and folder pages. The app and the MCP server both use it, so it never makes a request.

const normalizeText = (value: string): string =>
  value.replace(/\s+/g, " ").trim();

const toAbsoluteUrl = (href: string, baseUrl: string): string => {
  if (href.startsWith("http://") || href.startsWith("https://")) {
    return href;
  }

  if (href.startsWith("//")) {
    return `https:${href}`;
  }

  if (href.startsWith("/")) {
    return `${baseUrl}${href}`;
  }

  return `${baseUrl}/${href.replace(/^\.?\//, "")}`;
};

const parseSectionNumber = (sectionId: string, dataSectionId: string | null): number | null => {
  if (dataSectionId && /^\d+$/.test(dataSectionId)) {
    return Number(dataSectionId);
  }

  const match = sectionId.match(/section-(\d+)/);
  if (!match) return null;
  return Number(match[1]);
};

const resolveModuleType = (className: string): LmsResourceModuleType => {
  const match = className.match(/modtype_([a-z0-9_]+)/i);
  const modType = match?.[1]?.toLowerCase();

  switch (modType) {
    case "forum":
    case "attendance":
    case "resource":
    case "folder":
    case "assign":
    case "quiz":
    case "vpl":
      return modType;
    default:
      return "unknown";
  }
};

const extractCmid = (activityId: string, activityUrl: string): string | null => {
  const idMatch = activityId.match(/^module-(\d+)$/);
  if (idMatch) return idMatch[1];

  const urlMatch = activityUrl.match(/[?&]id=(\d+)/);
  return urlMatch?.[1] ?? null;
};

const stripTrailingTypeLabel = (title: string, typeLabel: string | null): string => {
  if (!typeLabel) return title;
  if (!title) return title;

  const loweredTitle = title.toLowerCase();
  const loweredType = typeLabel.toLowerCase();

  if (!loweredTitle.endsWith(loweredType)) {
    return title;
  }

  return title.slice(0, title.length - typeLabel.length).trim();
};

/** The file a resource page shows inside itself, when Moodle does not send the file directly. */
export const parseEmbeddedFile = (html: string, baseUrl: string): string | null => {
  const doc = parseHtml(html);
  const shown = querySelector(doc, ".resourcecontent [data*='pluginfile.php'], .resourcecontent [src*='pluginfile.php'], .resourceworkaround a[href*='pluginfile.php'], [role='main'] a[href*='/mod_resource/content/']");
  const address = getAttr(shown, "data") ?? getAttr(shown, "src") ?? getAttr(shown, "href");
  return address ? toAbsoluteUrl(address, baseUrl) : null;
};

/** The files inside a folder page. */
export const parseFolderPage = (html: string, parentNodeId: string, baseUrl: string): LmsResourceFileNode[] => {
  const doc = parseHtml(html);
  const links = querySelectorAll(doc, "main .foldertree a[href], .foldertree a[href]");
  
  const files: LmsResourceFileNode[] = [];
  const seenUrls = new Set<string>();
  
  for (let index = 0; index < links.length; index += 1) {
    const link = links[index];
    const href = getAttr(link, "href");
    if (!href) continue;
  
    const url = toAbsoluteUrl(href, baseUrl);
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);
  
    const nameFromText = normalizeText(getText(link));
    const fallbackName = `File ${index + 1}`;
    const fileName = nameFromText || fallbackName;
  
    files.push({
      id: `${parentNodeId}-file-${files.length + 1}`,
      name: fileName,
      url,
      fileType: "file",
    });
  }

  return files;
};

const parseActivityNode = (
  activity: Element,
  index: number,
  baseUrl: string,
): LmsResourceItemNode => {
  const className = getAttr(activity, "class") || "";
  const activityId = getAttr(activity, "id") || `module-unknown-${index + 1}`;

  const link = querySelector(activity, "a.aalink[href], a[href*='/mod/'][href]");
  const href = getAttr(link, "href") || "";
  const url = href ? toAbsoluteUrl(href, baseUrl) : `${baseUrl}/`;

  const instanceNameEl = querySelector(activity, ".instancename");
  const rawTitle = normalizeText(
    getText(instanceNameEl) || getText(link) || `Untitled item ${index + 1}`,
  );

  const rawTypeLabel = normalizeText(
    getText(querySelector(activity, ".instancename .accesshide")),
  );
  const typeLabel = rawTypeLabel || null;

  const title =
    stripTrailingTypeLabel(rawTitle, typeLabel) ||
    normalizeText(getText(link)) ||
    `Untitled item ${index + 1}`;

  const descriptionText = normalizeText(
    getText(querySelector(activity, ".description, .contentafterlink")),
  );
  const availabilityText = normalizeText(
    getText(querySelector(activity, ".availabilityinfo")),
  );

  const activityToggle = querySelector(activity, "[aria-expanded]");
  const activityExpanded = getAttr(activityToggle, "aria-expanded");
  const initiallyCollapsed =
    activityExpanded === "true"
      ? false
      : activityExpanded === "false"
        ? true
        : null;

  const moduleType = resolveModuleType(className);

  return {
    id: activityId,
    cmid: extractCmid(activityId, url),
    title,
    moduleType,
    typeLabel,
    fileTypeHint: /(?:\/f\/pdf|pdf)/i.test(getAttr(querySelector(activity,"img.activityicon"),"src")||"") ? "pdf" : /\/f\/image/i.test(getAttr(querySelector(activity,"img.activityicon"),"src")||"") ? "image" : null,
    url,
    description: descriptionText || null,
    availabilityText: availabilityText || null,
    initiallyCollapsed,
    children: [],
  };
};

/** Sections and items of a course. Folders come without their files. */
export const parseCoursePage = (html: string, courseId: string, baseUrl: string): LmsCourseResourcesTree => {
  const doc = parseHtml(html);

  const courseTitle =
    normalizeText(getText(querySelector(doc, "h1"))) || `Course ${courseId}`;

  const mainSectionSelector = "li.section.course-section.main";
  const fallbackSectionSelector = "li.course-section";

  const sectionNodes = querySelectorAll(doc, mainSectionSelector);
  const sectionsToParse =
    sectionNodes.length > 0
      ? sectionNodes
      : querySelectorAll(doc, fallbackSectionSelector);

  const sections: LmsResourceSectionNode[] = [];

  for (let sectionIndex = 0; sectionIndex < sectionsToParse.length; sectionIndex += 1) {
    const section = sectionsToParse[sectionIndex];
    const sectionId =
      getAttr(section, "id") ||
      getAttr(section, "data-sectionid") ||
      `section-${sectionIndex}`;

    const sectionName = normalizeText(
      getText(
        querySelector(
          section,
          "h3.sectionname, .course-section-header h3, .sectionname, h3",
        ),
      ),
    );

    const toggle = querySelector(
      section,
      "a.icons-collapse-expand[aria-expanded], button.icons-collapse-expand[aria-expanded], [aria-controls^='coursecontentcollapse'][aria-expanded]",
    );
    const ariaExpanded = getAttr(toggle, "aria-expanded");
    const sectionClassName = getAttr(section, "class") || "";

    const initiallyCollapsed =
      ariaExpanded === "true"
        ? false
        : ariaExpanded === "false"
          ? true
          : sectionClassName.includes("collapsed");

    const activityNodes = querySelectorAll(section, "li.activity");
    const items: LmsResourceItemNode[] = [];

    for (let activityIndex = 0; activityIndex < activityNodes.length; activityIndex += 1) {
      const activity = activityNodes[activityIndex];
      const item = parseActivityNode(activity, activityIndex, baseUrl);
      items.push(item);
    }

    if (items.length > 0) {
      sections.push({
        id: sectionId,
        sectionNumber: parseSectionNumber(sectionId, getAttr(section, "data-sectionid")),
        title: sectionName || `Section ${sectionIndex + 1}`,
        initiallyCollapsed,
        items,
      });
    }
  }

  return {
    courseId,
    courseTitle,
    sections,
    fetchedAt: Date.now(),
  };
};
