import type { LmsResourceItemNode, LmsResourceSectionNode } from "@/types";

export const sectionNodeKey = (section: LmsResourceSectionNode): string =>
  `section:${section.id}`;

export const itemNodeKey = (item: LmsResourceItemNode): string =>
  `item:${item.id}`;

/** A course colour with a little white in it, so it sits softly on black. */
export const softCourseColor = (color: string, isDark: boolean): string => {
  if (!isDark || !/^#[0-9a-f]{6}$/i.test(color)) return color;
  const soft = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(color.slice(at, at + 2), 16);
    return Math.round(channel + (255 - channel) * 0.25).toString(16).padStart(2, "0");
  });
  return `#${soft.join("")}`;
};
