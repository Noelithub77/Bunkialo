import { ConfirmModal } from "@/components/modals/confirm-modal";
import { useBunkActions } from "@/hooks/use-bunk-actions";
import { useAttendanceUIStore } from "@/stores/attendance-ui-store";
import type { DutyLeaveInfo } from "@/types";
import { DutyLeaveModal } from "./duty-leave-modal";

/** Popups every attendance tab can open. */
export function AttendanceDialogs({ dutyLeaves }: { dutyLeaves: DutyLeaveInfo[] }) {
  const { activeModal, openModal, closeModal } = useAttendanceUIStore();
  const { handleConfirmRemoveDL, handleConfirmRemovePresent } = useBunkActions();

  if (activeModal?.type === "duty-leave-list") {
    return (
      <DutyLeaveModal
        dutyLeaves={dutyLeaves}
        onClose={closeModal}
        onRemove={(courseId, bunkId) => openModal({ type: "confirm-remove-dl", courseId, bunkId })}
      />
    );
  }
  if (activeModal?.type !== "confirm-remove-dl" && activeModal?.type !== "confirm-remove-present") return null;
  const { type, courseId, bunkId } = activeModal;
  const duty = type === "confirm-remove-dl";
  return (
    <ConfirmModal
      visible
      title={duty ? "Remove duty leave?" : "Remove present mark?"}
      message={duty ? "This will count as a bunk again." : "This will count as an absence again."}
      confirmText="Remove" variant="destructive" icon="trash-outline"
      onCancel={closeModal}
      onConfirm={() => (duty ? handleConfirmRemoveDL : handleConfirmRemovePresent)(courseId, bunkId)}
    />
  );
}
