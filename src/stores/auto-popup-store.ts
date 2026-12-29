import type { AutoPopup } from "@/services/popup-queue";
import { create } from "zustand";

interface AutoPopupState {
  /** The popup that is open now because the app opened it by itself. */
  turn: AutoPopup | null;
  /** Decided once each time the app opens; the rest wait for the next times. */
  isDecided: boolean;
  decide: (popup: AutoPopup | null) => void;
  close: () => void;
}

export const useAutoPopupStore = create<AutoPopupState>()((set) => ({
  turn: null,
  isDecided: false,
  decide: (turn) => set({ turn, isDecided: true }),
  close: () => set({ turn: null }),
}));
