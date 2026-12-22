import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "./storage";

interface RewindState {
  /** The last finished semester whose Rewind was opened, so the dashboard stops offering it. */
  seenTerm: string | null;
  markSeen: (seenTerm: string) => void;
}

export const useRewindStore = create<RewindState>()(
  persist(
    (set) => ({ seenTerm: null, markSeen: (seenTerm) => set({ seenTerm }) }),
    { name: "rewind-v1", storage: createJSONStorage(() => zustandStorage) },
  ),
);
