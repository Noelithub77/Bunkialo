import { Colors } from "@/constants/theme";
import { softCourseColor } from "@/course/utils/course-utils";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useCourseStanding } from "@/hooks/use-course-standing";
import type { CourseAttendance, CourseBunkData } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { BunkCount } from "./bunk-count";

const PORTAL = "https://attendance.iiitkottayam.ac.in/student";

/** One course in Bunks. It opens the course page, or the course's details while editing. */
export function CourseCard({ course, bunkData, isEditMode, onEdit }: {
  course: CourseAttendance | null;
  bunkData: CourseBunkData | undefined;
  isEditMode: boolean;
  onEdit: () => void;
}) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const { attended, total, percent, count } = useCourseStanding(course, bunkData);
  const name = bunkData?.config?.alias || course?.courseName || bunkData?.courseName || "Custom course";
  const color = bunkData?.config?.color;
  const id = course?.lmsCourseId ?? course?.courseId ?? bunkData?.courseId;

  const open = () => {
    if (isEditMode) onEdit();
    else if (id) router.push({ pathname: "/course/[courseid]", params: { courseid: id, tab: "attendance" } });
  };

  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={isEditMode ? `Edit ${name}` : name} onPress={open}
      className="flex-row items-center gap-3 rounded-lg border py-3.5 pl-3.5 pr-4 active:opacity-70"
      style={{ backgroundColor: theme.background, borderColor: theme.border, borderLeftWidth: 3, borderLeftColor: color ? softCourseColor(color, isDark) : theme.border }}
    >
      <View className="flex-1 gap-1">
        <Text className="text-[16px] font-medium leading-[21px]" numberOfLines={3} style={{ color: theme.text }}>{name}</Text>
        <Text className="text-[13px]" style={{ color: theme.textSecondary }}>
          {bunkData?.isCustomCourse ? "Custom course" : total > 0 ? `${attended} of ${total}` : "No classes yet"}
          {total > 0 && <Text className="font-medium" style={{ color: theme.text }}>{`  ${Math.round(percent)}%`}</Text>}
        </Text>
      </View>
      {isEditMode ? (
        <Ionicons name="pencil" size={18} color={theme.amberInk} />
      ) : (
        <>
          {course?.attendanceCourseId && (
            <Pressable accessibilityRole="link" accessibilityLabel="Attendance portal" onPress={() => void Linking.openURL(PORTAL)} hitSlop={14} className="active:opacity-50">
              <Ionicons name="open-outline" size={18} color={theme.textSecondary} />
            </Pressable>
          )}
          {count ? <BunkCount value={count.value} caption={count.caption} /> : (
            <Pressable accessibilityRole="button" onPress={onEdit} hitSlop={8} className="rounded-full px-3.5 py-2 active:opacity-70" style={{ backgroundColor: theme.amberSoft }}>
              <Text className="text-[13px] font-semibold" style={{ color: theme.onAmber }}>Set up</Text>
            </Pressable>
          )}
        </>
      )}
    </Pressable>
  );
}
