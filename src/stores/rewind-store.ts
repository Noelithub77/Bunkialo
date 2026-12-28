import { fetchRewindSource } from "@/services/attendance/rewind-source";
import type { AcademicTermInfo } from "@/types";
import { isRewindStale, type RewindSource } from "@/utils/rewind";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "./storage";

interface RewindState {
  /** The last finished semester whose Rewind was opened, so the dashboard stops offering it. */
  seenTerm: string | null;
  /** The last semester a notification was planned or sent for. */
  toldTerm: string | null;
  /** The finished semester itself. It no longer changes, so it is kept. */
  source: RewindSource | null;
  loading: boolean;
  failed: boolean;
  markSeen: (seenTerm: string) => void;
  markTold: (toldTerm: string) => void;
  load: (term: AcademicTermInfo) => Promise<void>;
  clear: () => void;
}

const EMPTY = { seenTerm: null, toldTerm: null, source: null, loading: false, failed: false };
// A slow answer for one account must not land after signing in to another.
let session = 0;

export const useRewindStore = create<RewindState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      markSeen: (seenTerm) => set({ seenTerm }),
      markTold: (toldTerm) => set({ toldTerm }),
      load: async (term) => {
        const { source, loading } = get();
        if (loading || (source?.termId === term.id && !isRewindStale(source, term, Date.now()))) return;
        const asked = session;
        set({ loading: true, failed: false });
        try {
          const fresh = await fetchRewindSource(term);
          if (asked === session) set({ source: fresh });
        } catch (error) {
          console.warn("Rewind could not load", error);
          if (asked === session) set({ failed: true });
        } finally {
          if (asked === session) set({ loading: false });
        }
      },
      clear: () => {
        session += 1;
        set(EMPTY);
      },
    }),
    {
      name: "rewind-v1",
      storage: createJSONStorage(() => zustandStorage),
      partialize: ({ seenTerm, toldTerm, source }) => ({ seenTerm, toldTerm, source }),
    },
  ),
);
