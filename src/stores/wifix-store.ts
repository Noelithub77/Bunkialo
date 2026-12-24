import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "./storage";

interface WifixStore {
  autoReconnectEnabled: boolean;
  setAutoReconnectEnabled: (enabled: boolean) => void;
  signInNoticeEnabled: boolean;
  setSignInNoticeEnabled: (enabled: boolean) => void;
}

export const useWifixStore = create<WifixStore>()(
  persist(
    (set) => ({
      autoReconnectEnabled: true,
      setAutoReconnectEnabled: (enabled) =>
        set({ autoReconnectEnabled: enabled }),
      signInNoticeEnabled: true,
      setSignInNoticeEnabled: (enabled) => set({ signInNoticeEnabled: enabled }),
    }),
    {
      name: "wifix-settings-sqlite-v1",
      storage: createJSONStorage(() => zustandStorage),
      partialize: ({ autoReconnectEnabled, signInNoticeEnabled }) => ({ autoReconnectEnabled, signInNoticeEnabled }),
    },
  ),
);
