import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { haptic } from "@/utils/haptics";
import type { GpaCourseItem, GradeLetter } from "@/types";
import { Pressable, useWindowDimensions, View } from "react-native";
import { Text } from "@/components/ui/text";

const grades: GradeLetter[] = ["A", "A-", "B", "B-", "C", "C-", "D", "F"];

function gradeColor(grade: GradeLetter, dark: boolean) {
  if (grade === "A" || grade === "A-") return dark ? "#6EE7B7" : "#096444";
  if (grade === "B" || grade === "B-") return dark ? "#93C5FD" : "#164FA2";
  if (grade === "C" || grade === "C-") return dark ? Colors.dark.amberInk : Colors.light.amberInk;
  if (grade === "D") return dark ? "#FDBA74" : "#923800";
  return dark ? Colors.dark.dangerInk : Colors.light.dangerInk;
}

export function GradeSelector({ course, onChange }: {
  course: GpaCourseItem;
  onChange: (grade: GradeLetter) => void;
}) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const { width, fontScale } = useWindowDimensions();
  const split = (width - 40) / grades.length < 32 * fontScale;
  const color = gradeColor(course.grade, dark);

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={course.courseName}
      className="flex-row flex-wrap rounded-2xl border p-1"
      style={{ borderColor: theme.border }}
    >
      {grades.map((grade) => {
        const selected = grade === course.grade;
        return (
          <Pressable
            key={grade}
            accessibilityRole="radio"
            accessibilityLabel={`${course.courseName}, grade ${grade}`}
            accessibilityState={{ checked: selected }}
            onPress={() => {
              if (selected) return;
              onChange(grade);
              haptic("selection");
            }}
            className="min-h-[36px] items-center justify-center rounded-xl border py-1.5 active:opacity-70"
            style={{
              width: split ? "25%" : "12.5%",
              backgroundColor: selected ? color + "24" : "transparent",
              borderColor: selected ? color + "70" : "transparent",
            }}
          >
            <Text
              className={selected ? "text-sm font-bold" : "text-sm font-medium"}
              style={{ color: selected ? color : theme.textSecondary }}
            >
              {grade}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
