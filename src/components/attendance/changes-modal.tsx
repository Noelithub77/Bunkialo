import { haptic } from "@/utils/haptics";
import { extractCourseName, extractCourseCode } from "@/utils/course-name";
import { PopupSheet } from "@/components/ui/popup-sheet";
import { Colors } from "@/constants/theme";
import { findCreditsByCode } from "@/data/credits";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useAttendanceStore } from "@/stores/attendance-store";
import { getDisplayName, useBunkStore } from "@/stores/bunk-store";
import { useTimetableStore } from "@/stores/timetable-store";
import type {
  BunkRecord,
  CourseAttendance,
  CourseBunkData,
  HiddenCourseMeta,
} from "@/types";
import { getCurrentSemesterWindow } from "@/utils/semester-course-filter";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

interface ChangesModalProps {
  visible: boolean;
  onClose: () => void;
}

interface SectionProps {
  title: string;
  count?: number;
  children: ReactNode;
  defaultExpanded?: boolean;
}

const Section = ({
  title,
  count,
  children,
  defaultExpanded = true,
}: SectionProps) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  return (
    <View className="mb-4">
      <Pressable
        onPress={() => setExpanded((prev) => !prev)}
        className="flex-row items-center justify-between"
      >
        <Text className="text-[14px] font-semibold" style={{ color: theme.text }}>
          {title}
          {typeof count === "number" ? ` (${count})` : ""}
        </Text>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={16}
          color={theme.textSecondary}
        />
      </Pressable>
      {expanded && <View className="mt-2 gap-2">{children}</View>}
    </View>
  );
};

type CourseBunkEntry = { courseId: string; bunk: BunkRecord };

const flattenBunks = (courses: CourseBunkData[]): CourseBunkEntry[] => {
  const result: CourseBunkEntry[] = [];
  for (const course of courses) {
    for (const bunk of course.bunks) {
      result.push({ courseId: course.courseId, bunk });
    }
  }
  return result;
};

const getDefaultCredits = (course: CourseAttendance): number => {
  const code = course.courseCode || extractCourseCode(course.courseName);
  return findCreditsByCode(code) ?? 3;
};

const buildCourseMap = (courses: CourseBunkData[]) => {
  const map = new Map<string, CourseBunkData>();
  courses.forEach((course) => map.set(course.courseId, course));
  return map;
};

export function ChangesModal({ visible, onClose }: ChangesModalProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const { courses: attendanceCourses } = useAttendanceStore();
  const { courses: bunkCourses, hiddenCourses, restoreCourse } = useBunkStore();
  const { generateTimetable } = useTimetableStore();

  const courseMap = useMemo(() => buildCourseMap(bunkCourses), [bunkCourses]);

  const customCourses = useMemo(
    () => bunkCourses.filter((course) => course.isCustomCourse),
    [bunkCourses],
  );
  const hiddenCourseList = useMemo(
    () =>
      Object.values(hiddenCourses).sort(
        (a, b) => b.hiddenAt - a.hiddenAt,
      ),
    [hiddenCourses],
  );

  const allEntries = useMemo(() => flattenBunks(bunkCourses), [bunkCourses]);
  const manualBunks = allEntries.filter(({ bunk }) => bunk.source === "user");
  const dutyLeaves = allEntries.filter(({ bunk }) => bunk.isDutyLeave);
  const presentMarks = allEntries.filter(({ bunk }) => bunk.isMarkedPresent);

  const configChanges = useMemo(() => {
    return attendanceCourses
      .map((course) => {
        const bunkCourse = courseMap.get(course.courseId);
        if (!bunkCourse?.config) return null;
        const defaultAlias = extractCourseName(course.courseName);
        const defaultCredits = getDefaultCredits(course);
        const aliasChanged = bunkCourse.config.alias !== defaultAlias;
        const creditsChanged = bunkCourse.config.credits !== defaultCredits;
        if (!aliasChanged && !creditsChanged) return null;
        return {
          courseId: course.courseId,
          name: getDisplayName(bunkCourse),
          aliasChanged,
          creditsChanged,
          defaultAlias,
          currentAlias: bunkCourse.config.alias,
          defaultCredits,
          currentCredits: bunkCourse.config.credits,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [attendanceCourses, courseMap]);

  const hasChanges =
    hiddenCourseList.length > 0 ||
    customCourses.length > 0 ||
    manualBunks.length > 0 ||
    dutyLeaves.length > 0 ||
    presentMarks.length > 0 ||
    configChanges.length > 0;

  const handleRestoreCourse = (hiddenCourse: HiddenCourseMeta) => {
    const keepVisibleForSemesterKey =
      hiddenCourse.reason === "auto-semester"
        ? hiddenCourse.semesterKey ?? getCurrentSemesterWindow().semesterKey
        : undefined;
    restoreCourse(hiddenCourse.courseId, { keepVisibleForSemesterKey });
    haptic("success");
    generateTimetable();
  };

  const renderBunkGroup = (title: string, entries: CourseBunkEntry[]) => {
    if (entries.length === 0) return null;
    const grouped = new Map<string, BunkRecord[]>();
    entries.forEach((entry) => {
      const existing = grouped.get(entry.courseId) ?? [];
      existing.push(entry.bunk);
      grouped.set(entry.courseId, existing);
    });

    return (
      <Section title={title} count={entries.length} defaultExpanded={false}>
        {Array.from(grouped.entries()).map(([courseId, items]) => {
          const course = courseMap.get(courseId);
          return (
            <View key={courseId} className="gap-2">
              <Text className="text-[13px] font-semibold" style={{ color: theme.text }}>
                {course ? getDisplayName(course) : "Unknown course"}
              </Text>
              {items.map((bunk) => (
                <View
                  key={bunk.id}
                  className="flex-row items-center justify-between rounded-lg p-2"
                  style={{ backgroundColor: theme.group }}
                >
                  <View className="flex-1 gap-0.5">
                    <Text className="text-[12px] font-medium" style={{ color: theme.text }}>
                      {bunk.date}
                    </Text>
                    {bunk.timeSlot && (
                      <Text
                        className="text-[10px]"
                        style={{ color: theme.textSecondary }}
                      >
                        {bunk.timeSlot}
                      </Text>
                    )}
                    {bunk.note ? (
                      <Text
                        className="text-[10px]"
                        style={{ color: theme.textSecondary }}
                      >
                        Note: {bunk.note}
                      </Text>
                    ) : null}
                  </View>
                  {bunk.isDutyLeave && (
                    <View
                      className="rounded-lg px-2 py-0.5"
                      style={{ backgroundColor: Colors.status.info + "20" }}
                    >
                      <Text
                        className="text-[10px] font-bold"
                        style={{ color: Colors.status.info }}
                      >
                        DL
                      </Text>
                    </View>
                  )}
                  {bunk.isMarkedPresent && (
                    <View
                      className="rounded-lg px-2 py-0.5"
                      style={{ backgroundColor: Colors.status.success + "20" }}
                    >
                      <Text
                        className="text-[10px] font-bold"
                        style={{ color: Colors.status.success }}
                      >
                        Present
                      </Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
          );
        })}
      </Section>
    );
  };

  return (
    <PopupSheet visible={visible} onClose={onClose} title="Changes" icon="time-outline">
      <ScrollView
        contentContainerClassName="pb-8"
        showsVerticalScrollIndicator={false}
      >
        {!hasChanges && (
          <View
            className="mb-6 items-center gap-2 rounded-xl p-6"
            style={{ backgroundColor: theme.group }}
          >
            <Ionicons
              name="sparkles-outline"
              size={32}
              color={theme.textSecondary}
            />
            <Text className="text-center text-[12px]" style={{ color: theme.textSecondary }}>
              No changes yet.
            </Text>
          </View>
        )}

        {customCourses.length > 0 && (
          <Section title="Custom courses" count={customCourses.length}>
            {customCourses.map((course) => (
              <View
                key={course.courseId}
                className="flex-row items-center justify-between rounded-lg p-2"
                style={{ backgroundColor: theme.group }}
              >
                <View className="flex-1">
                  <Text className="text-[13px] font-semibold" style={{ color: theme.text }}>
                    {getDisplayName(course)}
                  </Text>
                </View>
              </View>
            ))}
          </Section>
        )}

        {hiddenCourseList.length > 0 && (
          <Section title="Hidden courses" count={hiddenCourseList.length}>
            {hiddenCourseList.map((hiddenCourse) => (
              <View
                key={hiddenCourse.courseId}
                className="flex-row items-center justify-between rounded-lg p-2"
                style={{ backgroundColor: theme.group }}
              >
                <View className="mr-2 flex-1">
                  <Text className="text-[13px] font-semibold" style={{ color: theme.text }}>
                    {extractCourseName(hiddenCourse.courseName)}
                  </Text>
                  <Text
                    className="mt-0.5 text-[11px]"
                    style={{ color: theme.textSecondary }}
                  >
                    Hidden from app views
                  </Text>
                </View>
                <View className="mr-2 rounded-lg px-2 py-0.5" style={{
                  backgroundColor:
                    hiddenCourse.reason === "manual"
                      ? Colors.status.warning + "20"
                      : Colors.status.info + "20",
                }}>
                  <Text
                    className="text-[10px] font-bold"
                    style={{
                      color:
                        hiddenCourse.reason === "manual"
                          ? Colors.status.warning
                          : Colors.status.info,
                    }}
                  >
                    {hiddenCourse.reason === "manual" ? "Manual" : "Auto"}
                  </Text>
                </View>
                <Pressable
                  onPress={() => handleRestoreCourse(hiddenCourse)}
                  className="rounded-lg px-2 py-1"
                  style={{ backgroundColor: Colors.status.success + "20" }}
                >
                  <Text
                    className="text-[11px] font-semibold"
                    style={{ color: Colors.status.success }}
                  >
                    Restore
                  </Text>
                </Pressable>
              </View>
            ))}
          </Section>
        )}

        {configChanges.length > 0 && (
          <Section title="Course settings" count={configChanges.length}>
            {configChanges.map((change) => (
              <View
                key={change.courseId}
                className="flex-row items-center justify-between rounded-lg p-2"
                style={{ backgroundColor: theme.group }}
              >
                <View className="flex-1">
                  <Text className="text-[13px] font-semibold" style={{ color: theme.text }}>
                    {change.name}
                  </Text>
                  {change.aliasChanged && (
                    <Text
                      className="mt-0.5 text-[11px]"
                      style={{ color: theme.textSecondary }}
                    >
                      Alias: {change.defaultAlias} {"->"}{" "}
                      {change.currentAlias}
                    </Text>
                  )}
                  {change.creditsChanged && (
                    <Text
                      className="mt-0.5 text-[11px]"
                      style={{ color: theme.textSecondary }}
                    >
                      Credits: {change.defaultCredits} {"->"}{" "}
                      {change.currentCredits}
                    </Text>
                  )}
                </View>
              </View>
            ))}
          </Section>
        )}

        {renderBunkGroup("Manual bunks", manualBunks)}
        {renderBunkGroup("Duty leave", dutyLeaves)}
        {renderBunkGroup("Marked present", presentMarks)}
      </ScrollView>
    </PopupSheet>
  );
}
