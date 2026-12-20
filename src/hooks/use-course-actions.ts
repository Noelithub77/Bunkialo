import { useAttendanceUIStore } from "@/stores/attendance-ui-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useTimetableStore } from "@/stores/timetable-store";
import type { CourseBunkData, CourseConfig, CustomCourseInput } from "@/types";
import * as Haptics from "expo-haptics";
import { useCallback } from "react";

export const useCourseActions = () => {
  const {
    updateCourseConfig,
    addBunk,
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

  // add bunk handler
  const handleAddBunk = useCallback(
    (course: CourseBunkData, date: string, timeSlot: string, note: string) => {
      addBunk(course.courseId, {
        date,
        description: "Manual entry",
        timeSlot,
        note,
        isDutyLeave: false,
        dutyLeaveNote: "",
        isMarkedPresent: false,
        presenceNote: "",
      });
      closeModal();
    },
    [addBunk, closeModal],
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
    Haptics.selectionAsync();
  }, [openModal]);

  const handleToggleEditMode = useCallback(() => {
    toggleEditMode();
    Haptics.selectionAsync();
  }, [toggleEditMode]);

  return {
    handleSaveCourse,
    handleAddBunk,
    handleCreateCourse,
    handleDeleteCourse,
    handleRestoreCourse,
    handleOpenCreateCourse,
    handleToggleEditMode,
  };
};
