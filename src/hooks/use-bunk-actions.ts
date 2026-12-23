import { useAttendanceUIStore } from "@/stores/attendance-ui-store";
import { useBunkStore } from "@/stores/bunk-store";
import type { AttendanceRecord, BunkRecord } from "@/types";
import {
  parseTimeSlot,
  recordsReferToSameSession,
} from "@/utils/attendance-helpers";
import { haptic } from "@/utils/haptics";
import { useCallback } from "react";

export const useBunkActions = () => {
  const {
    courses: bunkCourses,
    addBunk,
    markAsDutyLeave,
    removeDutyLeave,
    markAsPresent,
    removePresenceCorrection,
    updateBunkNote,
  } = useBunkStore();

  const { openModal, closeModal } = useAttendanceUIStore();

  // find matching bunk by record
  const findMatchingBunk = useCallback(
    (courseId: string, record: AttendanceRecord): BunkRecord | null => {
      const course = bunkCourses.find((c) => c.courseId === courseId);
      if (!course) return null;
      return (
        course.bunks.find((b) => recordsReferToSameSession(b, record)) || null
      );
    },
    [bunkCourses],
  );

  // handlers for All Bunks tab
  const handleMarkPresentAbsences = useCallback(
    (courseId: string, record: AttendanceRecord) => {
      openModal({ type: "presence-input", courseId, record });
    },
    [openModal],
  );

  const handleMarkDLAbsences = useCallback(
    (courseId: string, record: AttendanceRecord) => {
      openModal({ type: "dl-input", courseId, record });
    },
    [openModal],
  );

  const handleConfirmPresentAbsences = useCallback(
    (
      note: string,
      modal: { courseId: string; record: AttendanceRecord } | null,
    ) => {
      if (!modal) return;
      const existingBunk = findMatchingBunk(modal.courseId, modal.record);
      if (existingBunk) {
        markAsPresent(modal.courseId, existingBunk.id, note);
      } else {
        addBunk(modal.courseId, {
          date: modal.record.date,
          description: modal.record.description,
          timeSlot: parseTimeSlot(modal.record.date),
          note: "",
          isDutyLeave: false,
          dutyLeaveNote: "",
          isMarkedPresent: true,
          presenceNote: note,
        });
      }
      closeModal();
      haptic("success");
    },
    [addBunk, closeModal, findMatchingBunk, markAsPresent],
  );

  const handleConfirmDLAbsences = useCallback(
    (
      note: string,
      modal: { courseId: string; record: AttendanceRecord } | null,
    ) => {
      if (!modal) return;
      const existingBunk = findMatchingBunk(modal.courseId, modal.record);
      if (existingBunk) {
        if (existingBunk.isMarkedPresent) {
          removePresenceCorrection(modal.courseId, existingBunk.id);
        }
        markAsDutyLeave(modal.courseId, existingBunk.id, note);
      } else {
        addBunk(modal.courseId, {
          date: modal.record.date,
          description: modal.record.description,
          timeSlot: parseTimeSlot(modal.record.date),
          note: "",
          isDutyLeave: true,
          dutyLeaveNote: note,
          isMarkedPresent: false,
          presenceNote: "",
        });
      }
      closeModal();
      haptic("success");
    },
    [
      addBunk,
      closeModal,
      findMatchingBunk,
      markAsDutyLeave,
      removePresenceCorrection,
    ],
  );

  // handlers for Courses tab
  const handleMarkDLCourses = useCallback(
    (courseId: string, bunkId: string) => {
      openModal({ type: "dl-input-bunk", courseId, bunkId });
    },
    [openModal],
  );

  const handleConfirmDLCourses = useCallback(
    (note: string, modal: { courseId: string; bunkId: string } | null) => {
      if (!modal) return;
      markAsDutyLeave(modal.courseId, modal.bunkId, note);
      haptic("success");
      closeModal();
    },
    [closeModal, markAsDutyLeave],
  );

  const handleMarkPresentCourses = useCallback(
    (courseId: string, bunkId: string) => {
      openModal({ type: "presence-input-bunk", courseId, bunkId });
    },
    [openModal],
  );

  const handleConfirmPresenceCourses = useCallback(
    (note: string, modal: { courseId: string; bunkId: string } | null) => {
      if (!modal) return;
      markAsPresent(modal.courseId, modal.bunkId, note);
      haptic("success");
      closeModal();
    },
    [closeModal, markAsPresent],
  );

  // confirm dialog handlers
  const handleConfirmRemoveDL = useCallback(
    (courseId: string, bunkId: string) => {
      removeDutyLeave(courseId, bunkId);
      haptic("success");
      closeModal();
    },
    [closeModal, removeDutyLeave],
  );

  const handleConfirmRemovePresent = useCallback(
    (courseId: string, bunkId: string) => {
      removePresenceCorrection(courseId, bunkId);
      haptic("success");
      closeModal();
    },
    [closeModal, removePresenceCorrection],
  );

  return {
    findMatchingBunk,
    handleMarkPresentAbsences,
    handleMarkDLAbsences,
    handleConfirmPresentAbsences,
    handleConfirmDLAbsences,
    handleMarkDLCourses,
    handleConfirmDLCourses,
    handleMarkPresentCourses,
    handleConfirmPresenceCourses,
    handleConfirmRemoveDL,
    handleConfirmRemovePresent,
    updateBunkNote,
  };
};
