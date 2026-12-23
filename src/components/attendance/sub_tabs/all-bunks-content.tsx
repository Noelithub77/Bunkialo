import { useDirectionalRefresh } from "@/hooks/use-directional-refresh";
import { Colors } from "@/constants/theme";
import { useBunkActions } from "@/hooks/use-bunk-actions";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useAttendanceUIStore } from "@/stores/attendance-ui-store";
import { useCallback } from "react";
import { Platform, RefreshControl, ScrollView } from "react-native";
import { AttendanceNoteModal } from "./../attendance-note-modal";
import { TotalAbsenceCalendar } from "./../total-absence-calendar";

export const AllBunksContent = () => {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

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
          <RefreshControl
            enabled={Platform.OS !== "web" && refreshGesture.enabled}
            refreshing={isLoading}
            onRefresh={refreshGesture.onRefresh}
            tintColor={theme.text}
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
