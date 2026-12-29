import type { AutopilotSettings } from "@/types";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "./storage";

interface AutopilotState extends AutopilotSettings {
  change: (settings: Partial<AutopilotSettings>) => void;
}

export const useAutopilotStore = create<AutopilotState>()(
  persist(
    (set) => ({
      enabled: false,
      leadMinutes: 60,
      vibrateAfterBreaks: true,
      quietInClass: true,
      skippedDate: null,
      change: (settings) => set(settings),
    }),
    { name: "autopilot-v1", storage: createJSONStorage(() => zustandStorage) },
  ),
);
