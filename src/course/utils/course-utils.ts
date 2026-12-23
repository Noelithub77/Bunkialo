import { Colors } from "@/constants/theme";
import type { LmsResourceItemNode, LmsResourceSectionNode } from "@/types";

export const sectionNodeKey = (section: LmsResourceSectionNode): string =>
  `section:${section.id}`;

export const itemNodeKey = (item: LmsResourceItemNode): string =>
  `item:${item.id}`;

export const resolveCourseColorFallback = (courseId: string): string => {
  const parsedId = Number(courseId);
  if (Number.isFinite(parsedId)) {
    return Colors.courseColors[parsedId % Colors.courseColors.length];
  }

  const hash = courseId
    .split("")
    .reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return Colors.courseColors[hash % Colors.courseColors.length];
};

/** A course colour with a little white in it, so it sits softly on black. */
export const softCourseColor = (color: string, isDark: boolean): string => {
  if (!isDark || !/^#[0-9a-f]{6}$/i.test(color)) return color;
  const soft = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(color.slice(at, at + 2), 16);
    return Math.round(channel + (255 - channel) * 0.25).toString(16).padStart(2, "0");
  });
  return `#${soft.join("")}`;
};
