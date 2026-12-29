import { PullRefresh } from "@/components/ui/pull-refresh";
import { useDirectionalRefresh } from "@/hooks/use-directional-refresh";
import { useBunkActions } from "@/hooks/use-bunk-actions";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useAttendanceUIStore } from "@/stores/attendance-ui-store";
import { useCallback } from "react";
import { Platform, ScrollView } from "react-native";
import { AttendanceNoteModal } from "./../attendance-note-modal";
import { TotalAbsenceCalendar } from "./../total-absence-calendar";

export const AllBunksContent = () => {
  const { isLoading, fetchAttendance } = useAttendanceStore();
  const { activeModal, openModal, closeModal } = useAttendanceUIStore();

  const {
    handleMarkPresentAbsences,
    handleMarkDLAbsences,
    handleConfirmPresentAbsences,
    handleConfirmDLAbsences,
  } = useBunkActions();

  const handleRefresh = useCallback(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  // modal visibility checks
  const isDLInputVisible = activeModal?.type === "dl-input";
  const isPresenceInputVisible = activeModal?.type === "presence-input";
  const refreshGesture = useDirectionalRefresh(handleRefresh);

  return (
    <>
      <ScrollView
        {...refreshGesture.touchHandlers}
        className="flex-1"
        contentContainerClassName="p-4 pb-12"
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        refreshControl={
          <PullRefresh
            enabled={Platform.OS !== "web" && refreshGesture.enabled}
            refreshing={isLoading}
            onRefresh={refreshGesture.onRefresh}
          />
        }
      >
        <TotalAbsenceCalendar
          onMarkPresent={handleMarkPresentAbsences}
          onMarkDL={handleMarkDLAbsences}
          onRemoveDL={(courseId, bunkId) =>
            openModal({ type: "confirm-remove-dl", courseId, bunkId })
          }
          onRemovePresent={(courseId, bunkId) =>
            openModal({ type: "confirm-remove-present", courseId, bunkId })
          }
        />
      </ScrollView>

      {isPresenceInputVisible && (
        <AttendanceNoteModal
          kind="presence"
          visible={isPresenceInputVisible}
          onClose={closeModal}
          onConfirm={(note) => {
            if (activeModal?.type === "presence-input") {
              handleConfirmPresentAbsences(note, {
                courseId: activeModal.courseId,
                record: activeModal.record,
              });
            }
          }}
        />
      )}

      {isDLInputVisible && (
        <AttendanceNoteModal
          kind="duty-leave"
          visible={isDLInputVisible}
          onClose={closeModal}
          onConfirm={(note) => {
            if (activeModal?.type === "dl-input") {
              handleConfirmDLAbsences(note, {
                courseId: activeModal.courseId,
                record: activeModal.record,
              });
            }
          }}
        />
      )}
    </>
  );
};
