import { getAttr, getText, parseHtml, querySelector, querySelectorAll } from "@/utils/html-parser";
import type { Element } from "domhandler";

// Reads Moodle's grade pages for the MCP server, so it never makes a request.

export interface CourseGrade {
  name: string;
  grade: string | null;
  range: string | null;
  percentage: string | null;
  feedback: string | null;
}

const textOf = (element: Element | null): string | null => {
  const text = getText(element).replace(/\s+/g, " ").trim();
  return text && text !== "-" ? text : null;
};

/** Read `/grade/report/user/index.php?id=…`. Rows without a grade column are headings and are left out. */
export const parseCourseGrades = (html: string): CourseGrade[] =>
  querySelectorAll(parseHtml(html), "table.user-grade tr").flatMap((row) => {
    const cell = (column: string) => querySelector(row, `td.column-${column}`);
    // Moodle puts the item's type and the actions menu beside its name.
    const heading = querySelector(row, "th.column-itemname");
    const name = textOf(heading && (querySelector(heading, ".gradeitemheader") ?? heading));
    if (!name || !cell("grade")) return [];
    return [{
      feedback: textOf(cell("feedback")),
      grade: textOf(cell("grade")),
      name,
      percentage: textOf(cell("percentage")),
      range: textOf(cell("range")),
    }];
  });

/** What the teacher wrote about a submission, such as Grade and Feedback comments, from an assignment's page. */
export const parseSubmissionFeedback = (html: string, baseUrl: string) => {
  const root = querySelector(parseHtml(html), ".feedback");
  if (!root) return null;
  const notes = querySelectorAll(root, "tr").flatMap((row) => {
    const label = textOf(querySelector(row, "th") ?? querySelector(row, "td.cell.c0"));
    const cells = querySelectorAll(row, "td");
    const value = textOf(cells[cells.length - 1] ?? null);
    return label && value && label !== value ? [{ label, value }] : [];
  });
  const files = querySelectorAll(root, "a[href*='pluginfile.php']").flatMap((link) => {
    const href = getAttr(link, "href");
    return href ? [{ name: textOf(link) ?? "File", url: new URL(href, baseUrl).href }] : [];
  });
  return notes.length || files.length ? { files, notes } : null;
};
