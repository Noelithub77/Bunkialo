import type { AttendanceRecord, CourseBunkData } from "@/types";
import { create } from "zustand";

// discriminated union for all modal states
export type ModalState =
  | { type: "dl-input"; courseId: string; record: AttendanceRecord }
  | { type: "presence-input"; courseId: string; record: AttendanceRecord }
  | { type: "course-edit"; course: CourseBunkData }
  | { type: "create-course" }
  | { type: "changes" }
  | { type: "duty-leave-list" }
  | {
      type: "bunk-transfer";
      scope: "duty-leave" | "all-bunks";
    }
  | { type: "confirm-remove-dl"; courseId: string; bunkId: string }
  | { type: "confirm-remove-present"; courseId: string; bunkId: string }
  | null;

export type TabType = "absences" | "courses" | "leave";
/** What the number on every course card counts. */
export type BunkBasis = "full-sem" | "from-80";

interface AttendanceUIState {
  activeTab: TabType;
  bunkBasis: BunkBasis;
  showTooltip: boolean;
  isEditMode: boolean;
  activeModal: ModalState;
}

interface AttendanceUIActions {
  setActiveTab: (tab: TabType) => void;
  toggleBunkBasis: () => void;
  setShowTooltip: (show: boolean) => void;
  setIsEditMode: (edit: boolean) => void;
  toggleEditMode: () => void;
  openModal: (modal: ModalState) => void;
  closeModal: () => void;
  resetUI: () => void;
}

const initialState: AttendanceUIState = {
  activeTab: "courses",
  bunkBasis: "full-sem",
  showTooltip: false,
  isEditMode: false,
  activeModal: null,
};

export const useAttendanceUIStore = create<
  AttendanceUIState & AttendanceUIActions
>()((set) => ({
  ...initialState,

  setActiveTab: (tab) => set({ activeTab: tab }),
  toggleBunkBasis: () => set((state) => ({ bunkBasis: state.bunkBasis === "full-sem" ? "from-80" : "full-sem" })),
  setShowTooltip: (show) => set({ showTooltip: show }),
  setIsEditMode: (edit) => set({ isEditMode: edit }),
  toggleEditMode: () => set((state) => ({ isEditMode: !state.isEditMode })),
  openModal: (modal) => set({ activeModal: modal }),
  closeModal: () => set({ activeModal: null }),
  resetUI: () => set(initialState),
}));

// selectors for modal type checks
export const selectIsModalOpen =
  (type: NonNullable<ModalState>["type"]) => (state: AttendanceUIState) =>
    state.activeModal?.type === type;

export const selectModalPayload = <T extends NonNullable<ModalState>["type"]>(
  state: AttendanceUIState,
  type: T,
): Extract<ModalState, { type: T }> | null => {
  if (state.activeModal?.type === type) {
    return state.activeModal as Extract<ModalState, { type: T }>;
  }
  return null;
};
