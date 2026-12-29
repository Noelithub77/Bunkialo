import { PullRefresh } from "@/components/ui/pull-refresh";
import { useDirectionalRefresh } from "@/hooks/use-directional-refresh";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useCourseActions } from "@/hooks/use-course-actions";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useAttendanceUIStore } from "@/stores/attendance-ui-store";
import { useBunkStore } from "@/stores/bunk-store";
import type { CourseAttendance } from "@/types";
import { useCallback, useMemo } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  View,
} from "react-native";
import { Text } from "@/components/ui/text";
import { ChangesModal } from "../changes-modal";
import { CourseEditModal } from "../course-edit-modal";
import { CourseCard } from "../course-card";

const getEffectiveCoursePercentage = (
  course: CourseAttendance | null,
): number => {
  if (!course) return Number.POSITIVE_INFINITY;

  return course.percentage;
};

const CourseSeparator = () => <View className="h-2.5" />;

export const CoursesContent = () => {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const { courses, isLoading, lastSyncTime, fetchAttendance } =
    useAttendanceStore();
  const { courses: bunkCourses, hiddenCourses } = useBunkStore();
  const { activeModal, isEditMode, openModal, closeModal } =
    useAttendanceUIStore();

  const { handleSaveCourse, handleCreateCourse, handleDeleteCourse } = useCourseActions();

  const visibleAttendanceCourses = useMemo(
    () => courses.filter((course) => !hiddenCourses[course.courseId]),
    [courses, hiddenCourses],
  );

  const visibleBunkCourses = useMemo(
    () =>
      bunkCourses.filter(
        (course) => course.isCustomCourse || !hiddenCourses[course.courseId],
      ),
    [bunkCourses, hiddenCourses],
  );

  // combine LMS courses with custom courses
  const allCourses = useMemo(() => {
    const lmsCourseData = visibleAttendanceCourses.map((course) => ({
      course,
      bunkData: visibleBunkCourses.find((c) => c.courseId === course.courseId),
    }));
    const customCourseData = visibleBunkCourses
      .filter((c) => c.isCustomCourse)
      .map((bunkData) => ({
        course: null,
        bunkData,
      }));

    return [...lmsCourseData, ...customCourseData].sort((a, b) => {
      const aPercentage = getEffectiveCoursePercentage(a.course);
      const bPercentage = getEffectiveCoursePercentage(b.course);

      if (aPercentage !== bPercentage) {
        return aPercentage - bPercentage;
      }

      const aName =
        a.bunkData?.config?.alias ??
        a.course?.courseName ??
        a.bunkData?.courseId ??
        "";
      const bName =
        b.bunkData?.config?.alias ??
        b.course?.courseName ??
        b.bunkData?.courseId ??
        "";

      return aName.localeCompare(bName);
    });
  }, [visibleAttendanceCourses, visibleBunkCourses]);

  const handleRefresh = useCallback(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  // modal visibility checks
  const isCourseEditVisible = activeModal?.type === "course-edit";
  const isCreateCourseVisible = activeModal?.type === "create-course";
  const isChangesVisible = activeModal?.type === "changes";
  const renderEmpty = () => {
    if (isLoading) {
      return (
        <View className="items-center gap-4 py-12">
          <ActivityIndicator size="large" color={theme.text} />
          <Text className="text-[14px]" style={{ color: theme.textSecondary }}>
            Fetching attendance data...
          </Text>
        </View>
      );
    }
    return (
      <View className="items-center gap-4 py-12">
        <Text className="text-[14px]" style={{ color: theme.textSecondary }}>
          No courses found. Pull to refresh.
        </Text>
      </View>
    );
  };

  const renderFooter = () => {
    if (!lastSyncTime || visibleAttendanceCourses.length === 0) return null;
    return <View className="h-6" />;
  };

  const refreshGesture = useDirectionalRefresh(handleRefresh);

  return (
    <>
      <FlatList
        {...refreshGesture.touchHandlers}
        data={allCourses}
        keyExtractor={(item) =>
          item.bunkData?.courseId || item.course?.courseId || ""
        }
        renderItem={({ item }) => {
          const { course, bunkData } = item;
          return (
            <CourseCard
              course={course} bunkData={bunkData} isEditMode={isEditMode}
              onEdit={() => {
                if (bunkData) openModal({ type: "course-edit", course: bunkData });
              }}
            />
          );
        }}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={renderEmpty}
        contentContainerClassName="px-4 pt-1 pb-[100px]"
        ItemSeparatorComponent={CourseSeparator}
        removeClippedSubviews={Platform.OS !== "web"}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        refreshControl={
          <PullRefresh
            enabled={Platform.OS !== "web" && refreshGesture.enabled}
            refreshing={isLoading}
            onRefresh={refreshGesture.onRefresh}
          />
        }
      />

      {(isCourseEditVisible || isCreateCourseVisible) && (
        <CourseEditModal
          course={activeModal?.type === "course-edit" ? activeModal.course : null}
          onClose={closeModal}
          onCreate={handleCreateCourse}
          onSave={handleSaveCourse}
          onDelete={(course) => handleDeleteCourse(course.courseId)}
        />
      )}

      {isChangesVisible && (
        <ChangesModal visible={isChangesVisible} onClose={closeModal} />
      )}
    </>
  );
};
