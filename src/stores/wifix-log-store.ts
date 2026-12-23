import type { DashboardLog } from "@/types";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "./storage";

interface WifixLogStore {
  logs: DashboardLog[];
  hasHydrated: boolean;
  addLog: (message: string, type: DashboardLog["type"]) => void;
  /** Lines written by the native side, oldest first. */
  addLines: (lines: { at: number; message: string; type: DashboardLog["type"] }[]) => void;
  clearLogs: () => void;
  setHasHydrated: (hasHydrated: boolean) => void;
}

const generateLogId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export const useWifixLogStore = create<WifixLogStore>()(
  persist(
    (set) => ({
      logs: [],
      hasHydrated: false,

      setHasHydrated: (hasHydrated) => set({ hasHydrated }),

      addLog: (message, type) =>
        set((state) => {
          const newLog: DashboardLog = {
            id: generateLogId(),
            timestamp: Date.now(),
            message,
            type,
          };
          const logs = [newLog, ...state.logs].slice(0, 100);
          return { logs };
        }),

      addLines: (lines) =>
        set((state) => ({
          logs: [
            ...lines.map(({ at, message, type }) => ({ id: generateLogId(), timestamp: at, message, type })).toReversed(),
            ...state.logs,
          ].slice(0, 100),
        })),

      clearLogs: () => set({ logs: [] }),
    }),
    {
      name: "wifix-log-storage-sqlite-v1",
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({
        logs: state.logs,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
