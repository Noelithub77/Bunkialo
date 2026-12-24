import type { WifixEvent } from "@/types";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "./storage";

const KEPT = 200;

interface WifixLogStore {
  /** Newest first. */
  events: WifixEvent[];
  /** Takes them oldest first, as they happened. */
  add: (events: WifixEvent[]) => void;
}

export const useWifixLogStore = create<WifixLogStore>()(
  persist(
    (set) => ({
      events: [],
      add: (events) => set((state) => ({ events: [...events.toReversed(), ...state.events].slice(0, KEPT) })),
    }),
    {
      name: "wifix-log-storage-sqlite-v1",
      storage: createJSONStorage(() => zustandStorage),
      version: 1,
      // Earlier versions kept finished sentences, which say little and cannot be reworded.
      migrate: () => ({ events: [] }),
      partialize: ({ events }) => ({ events }),
    },
  ),
);
