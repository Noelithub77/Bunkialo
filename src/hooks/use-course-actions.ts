import { useAttendanceUIStore } from "@/stores/attendance-ui-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useTimetableStore } from "@/stores/timetable-store";
import type { CourseConfig, CustomCourseInput } from "@/types";
import { haptic } from "@/utils/haptics";
import { useCallback } from "react";

export const useCourseActions = () => {
  const {
    updateCourseConfig,
    addCustomCourse,
    deleteCourse,
    restoreCourse,
  } = useBunkStore();

  const generateTimetable = useTimetableStore((state) => state.generateTimetable);
  const { openModal, closeModal, toggleEditMode } = useAttendanceUIStore();

  const handleSaveCourse = useCallback(
    (courseId: string, config: CourseConfig) => {
      updateCourseConfig(courseId, config);
      generateTimetable();
      closeModal();
    },
    [generateTimetable, closeModal, updateCourseConfig],
  );

  const handleCreateCourse = useCallback(
    (input: CustomCourseInput) => {
      addCustomCourse(input);
      closeModal();
    },
    [addCustomCourse, closeModal],
  );

  const handleDeleteCourse = useCallback(
    (courseId: string) => {
      deleteCourse(courseId);
      haptic("action");
      generateTimetable();
    },
    [deleteCourse, generateTimetable],
  );

  const handleRestoreCourse = useCallback(
    (courseId: string, keepVisibleForSemesterKey?: string) => {
      restoreCourse(courseId, {
        keepVisibleForSemesterKey,
      });
      generateTimetable();
    },
    [generateTimetable, restoreCourse],
  );

  const handleOpenCreateCourse = useCallback(() => {
    openModal({ type: "create-course" });
  }, [openModal]);

  const handleToggleEditMode = useCallback(() => {
    toggleEditMode();
  }, [toggleEditMode]);

  return {
    handleSaveCourse,
    handleCreateCourse,
    handleDeleteCourse,
    handleRestoreCourse,
    handleOpenCreateCourse,
    handleToggleEditMode,
  };
};
