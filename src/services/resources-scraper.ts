import type { LmsCourseResourcesTree, LmsResourceFileNode } from "@/types";
import { parseCoursePage, parseFolderPage } from "@/utils/course-page";
import { debug } from "@/utils/debug";
import { isLoginHtml } from "@/utils/moodle-url";
import { api, BASE_URL } from "./api";

const fetchFolderFiles = async (folderUrl: string, parentNodeId: string): Promise<LmsResourceFileNode[]> => {
  let html: string;
  try {
    html = (await api.get<string>(folderUrl)).data;
  } catch (error) {
    debug.scraper(`Failed to load folder files for ${folderUrl}: ${String(error)}`);
    return [];
  }
  if (isLoginHtml(html)) throw new Error("Session expired while fetching folder resources");
  return parseFolderPage(html, parentNodeId, BASE_URL);
};

export const fetchCourseResources = async (
  courseId: string,
): Promise<LmsCourseResourcesTree> => {
  const response = await api.get<string>(`/course/view.php?id=${courseId}`);
  if (isLoginHtml(response.data)) {
    throw new Error("Session expired while fetching course resources");
  }
  const course = parseCoursePage(response.data, courseId, BASE_URL);
  // One folder at a time, as Moodle is slow with several.
  for (const item of course.sections.flatMap(({ items }) => items)) {
    if (item.moduleType !== "folder") continue;
    item.children = await fetchFolderFiles(item.url, item.id);
  }
  return course;
};
