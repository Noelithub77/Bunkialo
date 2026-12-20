import { Colors } from "@/constants/theme";

export const getRandomCourseColor = (): string => {
  return Colors.courseColors[
    Math.floor(Math.random() * Colors.courseColors.length)
  ];
};

// Keep each course visually consistent before its attendance configuration arrives.
export function timetableColor(courseId: string, configured?: string) {
  if (configured) return configured;
  let index = 0;
  for (const char of courseId) {
    index = (index * 31 + char.charCodeAt(0)) % Colors.courseColors.length;
  }
  return Colors.courseColors[index];
}
