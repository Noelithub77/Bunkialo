import { GradeSelector } from "@/components/gpa/grade-selector";
import { SemesterHistory } from "@/components/gpa/semester-history";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import { CardGlow } from "@/components/ui/card-glow";
import { Container } from "@/components/ui/container";
import { SheetIconButton } from "@/components/ui/popup-sheet";
import { Colors } from "@/constants/theme";
import { findCreditsByCode } from "@/data/credits";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useGpaStore } from "@/stores/gpa-store";
import type {
  CourseAttendance,
  CourseBunkData,
  GpaCourseItem,
  GradeLetter,
  SemesterGpaEntry,
} from "@/types";
import { extractCourseCode, extractCourseName } from "@/utils/course-name";
import { getCurrentTermId } from "@/utils/current-term";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { Text } from "@/components/ui/text";

const GRADE_POINTS: Record<GradeLetter, number> = {
  A: 10,
  "A-": 9,
  B: 8,
  "B-": 7,
  C: 6,
  "C-": 5,
  D: 4,
  F: 0,
};

const DEFAULT_GRADE: GradeLetter = "A";

const formatGpa = (value: number): string => {
  if (!Number.isFinite(value)) return "0.00";
  return value.toFixed(2);
};

const formatDelta = (value: number): string => {
  const normalized = Math.abs(value) < 0.005 ? 0 : value;
  const sign = normalized > 0 ? "+" : "";
  return `${sign}${normalized.toFixed(2)}`;
};

const buildCourseItems = (
  attendanceCourses: CourseAttendance[],
  bunkCourses: CourseBunkData[],
  courseGrades: Record<string, GradeLetter>,
): GpaCourseItem[] => {
  const bunkById = new Map(
    bunkCourses.map((course) => [course.courseId, course]),
  );

  const attendanceItems = attendanceCourses.map((course) => {
    const bunkCourse = bunkById.get(course.courseId);
    const extractedCode =
      bunkCourse?.config?.courseCode ?? extractCourseCode(course.courseName);
    const extractedName = bunkCourse?.config?.alias
      ? bunkCourse.config.alias
      : extractCourseName(course.courseName);
    const creditsFromStore = bunkCourse?.config?.credits;
    const creditsFromData = findCreditsByCode(extractedCode);
    const credits = creditsFromStore ?? creditsFromData ?? 3;

    return {
      courseId: course.courseId,
      courseName: extractedName || course.courseName,
      courseCode: extractedCode,
      credits,
      grade: courseGrades[course.courseId] ?? DEFAULT_GRADE,
    };
  });

  const attendanceIds = new Set(
    attendanceCourses.map((course) => course.courseId),
  );

  const customItems = bunkCourses
    .filter(
      (course) => course.isCustomCourse && !attendanceIds.has(course.courseId),
    )
    .map((course) => ({
      courseId: course.courseId,
      courseName: course.config?.alias || course.courseName,
      courseCode: course.config?.courseCode || "",
      credits: course.config?.credits ?? 3,
      grade: courseGrades[course.courseId] ?? DEFAULT_GRADE,
    }));

  return [...attendanceItems, ...customItems];
};

const summarizeSemester = (
  courses: GpaCourseItem[],
): { totalCredits: number; totalPoints: number; sgpa: number } => {
  const totalCredits = courses.reduce(
    (sum, course) => sum + (course.credits > 0 ? course.credits : 0),
    0,
  );
  const totalPoints = courses.reduce((sum, course) => {
    if (course.credits <= 0) return sum;
    return sum + course.credits * GRADE_POINTS[course.grade];
  }, 0);
  const sgpa = totalCredits > 0 ? totalPoints / totalCredits : 0;

  return { totalCredits, totalPoints, sgpa };
};

const summarizePreviousSemesters = (
  semesters: SemesterGpaEntry[],
): { totalCredits: number; totalPoints: number } => {
  return semesters.reduce(
    (acc, semester) => {
      if (semester.sgpa === null || semester.credits === null) return acc;
      if (semester.credits <= 0) return acc;
      return {
        totalCredits: acc.totalCredits + semester.credits,
        totalPoints: acc.totalPoints + semester.sgpa * semester.credits,
      };
    },
    { totalCredits: 0, totalPoints: 0 },
  );
};

function Score({ label, value, previous, best, expanded }: {
  label: string;
  value: number | null;
  previous: number | null;
  best: number | null;
  expanded: boolean;
}) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const change = previous !== null && value !== null ? value - previous : null;
  const changeColor = change === null || Math.abs(change) < 0.005
    ? theme.textSecondary : change > 0 ? dark ? "#6EE7B7" : "#096444" : theme.dangerInk;
  return (
    <View className="flex-1 gap-1">
      <Text className="text-sm" style={{ color: theme.textSecondary }}>{label}</Text>
      <Text
        className="text-[30px] font-semibold tracking-tight"
        style={{ color: dark ? Colors.gray[200] : theme.text, fontVariant: ["tabular-nums"] }}
      >
        {value === null ? "–" : formatGpa(value)}
      </Text>
      {change !== null && previous !== null && (
        <View className="flex-row flex-wrap items-center gap-x-1.5">
          <Text className="text-xs font-semibold" style={{ color: changeColor }}>
            {formatDelta(change)}
          </Text>
          <Text className="text-xs" style={{ color: theme.textSecondary }}>
            from {formatGpa(previous)}
          </Text>
        </View>
      )}
      {expanded && best !== null && (
        <Text className="mt-1 text-xs" style={{ color: theme.amberInk }}>All A grades · {formatGpa(best)}</Text>
      )}
    </View>
  );
}

export default function GpaCalculatorScreen() {
  const colorScheme = useColorScheme();
  const theme = colorScheme === "dark" ? Colors.dark : Colors.light;

  const attendanceCourses = useAttendanceStore((state) => state.courses);
  const bunkCourses = useBunkStore((state) => state.courses);

  const {
    courseGrades,
    previousSemesters,
    setCourseGrade,
    ensureCourseGrades,
    addSemester,
    resetCourseGrades,
  } = useGpaStore();
  const [showPrevSemModal, setShowPrevSemModal] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [showBest, setShowBest] = useState(false);
  const { height, fontScale } = useWindowDimensions();
  const pinSummary = height > 560 * fontScale;

  const courses = useMemo(() => {
    const termId = getCurrentTermId(attendanceCourses);
    return buildCourseItems(
      attendanceCourses.filter((course) => course.termId === termId),
      bunkCourses,
      courseGrades,
    );
  }, [attendanceCourses, bunkCourses, courseGrades]);

  const courseIds = useMemo(
    () => courses.map((course) => course.courseId),
    [courses],
  );

  const { totalCredits, totalPoints, sgpa } = useMemo(
    () => summarizeSemester(courses),
    [courses],
  );

  useEffect(() => {
    if (courseIds.length === 0) return;
    ensureCourseGrades(courseIds, DEFAULT_GRADE);
  }, [courseIds, ensureCourseGrades]);

  useEffect(() => {
    if (previousSemesters.length === 0) {
      addSemester({ credits: totalCredits > 0 ? totalCredits : 23 });
    }
  }, [addSemester, previousSemesters.length, totalCredits]);

  const { totalCredits: prevCredits, totalPoints: prevPoints } = useMemo(
    () => summarizePreviousSemesters(previousSemesters),
    [previousSemesters],
  );
  const prevCgpa = prevCredits > 0 ? prevPoints / prevCredits : 0;
  const prevSgpa = useMemo(() => {
    for (let index = previousSemesters.length - 1; index >= 0; index -= 1) {
      const value = previousSemesters[index]?.sgpa;
      if (value !== null && value !== undefined) return value;
    }
    return null;
  }, [previousSemesters]);

  const totalCreditsAll = totalCredits + prevCredits;
  const cgpa =
    totalCreditsAll > 0 ? (totalPoints + prevPoints) / totalCreditsAll : 0;

  const sgpaAllA = totalCredits > 0 ? GRADE_POINTS.A : 0;
  const cgpaAllA =
    totalCreditsAll > 0
      ? (prevPoints + totalCredits * GRADE_POINTS.A) / totalCreditsAll
      : 0;

  const missingCredits = courses.some((course) => course.credits <= 0);
  const hasChanges = courses.some((course) => course.grade !== DEFAULT_GRADE);
  const summary = (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: showBest }}
      accessibilityHint="Show or hide the scores for all A grades"
      onPress={() => setShowBest((visible) => !visible)}
      className="gap-4 overflow-hidden rounded-3xl border p-4 active:opacity-80"
      style={{
        backgroundColor: theme.background,
        borderColor: colorScheme === "dark" ? "#352D20" : theme.border,
      }}
    >
      {colorScheme === "dark" && <CardGlow color={theme.amberInk} muted />}
      <View className="flex-row flex-wrap items-center gap-2">
        <Text className="grow text-[15px] font-semibold" style={{ color: theme.text }}>This semester</Text>
        <Text className="text-xs" style={{ color: theme.textSecondary }}>
          {totalCredits} {totalCredits === 1 ? "credit" : "credits"}
        </Text>
        <Ionicons name={showBest ? "chevron-up" : "chevron-down"} size={14} color={theme.textSecondary} />
      </View>
      <View className="flex-row gap-4">
        <Score
          label="Semester"
          value={totalCredits > 0 ? sgpa : null}
          previous={prevSgpa}
          best={totalCredits > 0 ? sgpaAllA : null}
          expanded={showBest}
        />
        <View className="w-px" style={{ backgroundColor: theme.border }} />
        <Score
          label="Cumulative"
          value={totalCreditsAll > 0 ? cgpa : null}
          previous={totalCredits > 0 && prevCredits > 0 ? prevCgpa : null}
          best={totalCredits > 0 ? cgpaAllA : null}
          expanded={showBest}
        />
      </View>
      {missingCredits && (
        <Text className="text-xs" style={{ color: theme.amberInk }}>Courses without credits are excluded.</Text>
      )}
    </Pressable>
  );

  return (
    <Container>
      <View className="mx-auto w-full max-w-[680px] flex-1 gap-3 px-4 pt-3">
        <View className="flex-row items-center gap-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            className="-ml-2 h-[44px] w-[44px] items-center justify-center rounded-full active:opacity-60"
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={22} color={theme.text} />
          </Pressable>
          <Text accessibilityRole="header" className="flex-1 text-[26px] font-bold" style={{ color: theme.text }}>
            GPA
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous semesters"
            onPress={() => setShowPrevSemModal(true)}
            className="min-h-10 flex-row items-center gap-1.5 rounded-full border px-3 active:opacity-70"
            style={{ borderColor: theme.border }}
            hitSlop={4}
          >
            <Ionicons name="time-outline" size={16} color={theme.textSecondary} />
            <Text className="text-sm font-medium" style={{ color: theme.text }}>History</Text>
          </Pressable>
          {hasChanges && (
            <SheetIconButton icon="refresh-outline" label="Reset grades" onPress={() => setShowReset(true)} />
          )}
        </View>

        {pinSummary && summary}
        <ScrollView
          className="flex-1"
          contentContainerClassName="pb-8"
          showsVerticalScrollIndicator={false}
        >
          {!pinSummary && summary}
          <Text accessibilityRole="header" className="mb-1 mt-3 text-lg font-semibold" style={{ color: theme.text }}>
            Courses
          </Text>
          {courses.length === 0 && (
            <Text className="p-6 text-center text-sm" style={{ color: theme.textSecondary }}>
              Sync attendance to load courses.
            </Text>
          )}
          {courses.map((course, index) => {
            const lostPoints = (GRADE_POINTS[course.grade] - GRADE_POINTS.A) * course.credits;
            return (
              <View key={course.courseId} className="gap-2.5 py-3.5"
                style={{ borderColor: theme.border, borderTopWidth: index ? 1 : 0 }}>
                <View className="flex-row items-center gap-3">
                  <Text className="flex-1 text-[15px] font-medium leading-[21px]" style={{ color: colorScheme === "dark" ? Colors.gray[200] : theme.text }}>
                    {course.courseName}
                  </Text>
                  <Text className="text-xs" style={{ color: theme.textSecondary }}>
                    {course.credits} {course.credits === 1 ? "credit" : "credits"}
                  </Text>
                </View>
                <GradeSelector course={course} onChange={(grade) => setCourseGrade(course.courseId, grade)} />
                {lostPoints < 0 && totalCredits > 0 && (
                  <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
                    <Text className="text-xs" style={{ color: theme.textSecondary }}>Compared with A</Text>
                    <Text className="text-xs" style={{ color: theme.textSecondary }}>
                      Semester {formatDelta(lostPoints / totalCredits)}
                    </Text>
                    {prevCredits > 0 && (
                      <Text className="text-xs" style={{ color: theme.textSecondary }}>
                        Cumulative {formatDelta(lostPoints / totalCreditsAll)}
                      </Text>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>
      </View>
      {showPrevSemModal && (
        <SemesterHistory
          currentCredits={totalCredits}
          previousAverage={prevCredits > 0 ? prevCgpa : null}
          onClose={() => setShowPrevSemModal(false)}
        />
      )}
      <ConfirmModal
        visible={showReset}
        title="Reset grades?"
        message="All current grades will return to A. Previous semesters stay unchanged."
        icon="refresh-outline"
        confirmText="Reset"
        onConfirm={() => {
          resetCourseGrades(courseIds, DEFAULT_GRADE);
          setShowReset(false);
        }}
        onCancel={() => setShowReset(false)}
      />
    </Container>
  );
}
