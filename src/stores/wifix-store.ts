import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "./storage";

interface WifixStore {
  autoReconnectEnabled: boolean;
  setAutoReconnectEnabled: (enabled: boolean) => void;
}

export const useWifixStore = create<WifixStore>()(
  persist(
    (set) => ({
      autoReconnectEnabled: false,
      setAutoReconnectEnabled: (enabled) =>
        set({ autoReconnectEnabled: enabled }),
    }),
    {
      name: "wifix-settings-sqlite-v1",
      storage: createJSONStorage(() => zustandStorage),
      partialize: ({ autoReconnectEnabled }) => ({ autoReconnectEnabled }),
    },
  ),
);
