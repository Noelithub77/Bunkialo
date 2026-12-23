import { runWifix } from "@/services/wifix";
import type { WifixAction, WifixStatus } from "@/types";
import { create } from "zustand";

interface WifixStatusStore {
  /** Null until the first look. */
  status: WifixStatus | null;
  /** What WiFix is doing for the student. Quiet looks do not show. */
  doing: WifixAction | null;
  /** Null when WiFix is already busy. */
  run: (action: WifixAction, options?: { quiet?: boolean }) => Promise<WifixStatus | null>;
}

let looking = false;
// Wi-Fi changed during a look, so its answer may already be old.
let again = false;

/** The Wi-Fi as the dashboard and the WiFix page both show it. */
export const useWifixStatus = create<WifixStatusStore>()((set, get) => ({
  status: null,
  doing: null,
  run: async (action, { quiet = false } = {}) => {
    if (quiet && looking) again = true;
    if (get().doing || (quiet && looking)) return null;
    if (quiet) looking = true;
    else set({ doing: action });
    try {
      const status = await runWifix(action);
      // An action that started meanwhile knows better than this look.
      if (!quiet || !get().doing) set({ status });
      return status;
    } catch (error) {
      console.error("WiFix failed", error);
      const status: WifixStatus = { state: "offline", campus: get().status?.campus ?? false, problem: "unreachable" };
      if (!quiet) set({ status });
      return status;
    } finally {
      if (quiet) looking = false;
      else set({ doing: null });
      if (quiet && again) {
        again = false;
        void get().run("check", { quiet: true });
      }
    }
  },
}));
