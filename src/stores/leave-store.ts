import { createLeave, getLeaves, refusalCode, withdrawLeave } from "@/services/attendance/leave-api";
import type { LeaveDetails, LeaveDraft, LeavePage } from "@/types";
import { leaveErrorText } from "@/utils/leave";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "./storage";

const STALE_MS = 2 * 60_000;
const UNCLEAR = "No answer from the portal. Check your connection and try again.";

interface LeaveState extends LeavePage {
  /** Place, reason and phone from the last leave sent here. */
  details: LeaveDetails | null;
  lastSyncAt: number | null;
  loading: boolean;
  failed: boolean;
  load: (options?: { force?: boolean }) => Promise<void>;
  /** Sends one request. Returns what went wrong, or null once the portal has it. */
  send: (draft: LeaveDraft, dates: { fromDate: string; toDate: string }) => Promise<string | null>;
  withdraw: (id: string, reason: string) => Promise<string | null>;
  clear: () => void;
}

const EMPTY = { requests: [], longLeaveDays: 2, details: null, lastSyncAt: null, loading: false, failed: false };
// A slow answer for one account must not land after signing in to another.
let session = 0;

export const useLeaveStore = create<LeaveState>()(
  persist(
    (set, get) => {
      const fetchPage = async () => {
        const asked = session;
        const page = await getLeaves();
        if (asked === session) set({ ...page, lastSyncAt: Date.now(), failed: false });
        return page;
      };
      return {
        ...EMPTY,
        load: async ({ force = false } = {}) => {
          const { loading, lastSyncAt } = get();
          if (loading || (!force && lastSyncAt !== null && Date.now() - lastSyncAt < STALE_MS)) return;
          const asked = session;
          set({ loading: true });
          try {
            await fetchPage();
          } catch (error) {
            console.warn("Leave refresh failed", error);
            if (asked === session) set({ failed: true });
          } finally {
            if (asked === session) set({ loading: false });
          }
        },
        send: async (draft, dates) => {
          const known = new Set(get().requests.map(({ id }) => id));
          const details = { reason: draft.reason.trim(), destination: draft.destination.trim(), phone: draft.phone.trim() };
          try {
            await createLeave(draft, dates);
          } catch (error) {
            const code = refusalCode(error);
            if (code) return leaveErrorText(code);
            // The request may have arrived even though the answer did not.
            const page = await fetchPage().catch(() => null);
            const arrived = page?.requests.some(({ id, fromDate, toDate }) =>
              !known.has(id) && fromDate === dates.fromDate && toDate === dates.toDate);
            if (!arrived) return UNCLEAR;
            set({ details });
            return null;
          }
          set({ details });
          await fetchPage().catch(() => set({ failed: true }));
          return null;
        },
        withdraw: async (id, reason) => {
          try {
            await withdrawLeave(id, reason);
          } catch (error) {
            const code = refusalCode(error);
            if (code) return leaveErrorText(code);
            const page = await fetchPage().catch(() => null);
            return page?.requests.find((request) => request.id === id)?.status === "WITHDRAWN" ? null : UNCLEAR;
          }
          await fetchPage().catch(() => set({ failed: true }));
          return null;
        },
        clear: () => {
          session += 1;
          set(EMPTY);
        },
      };
    },
    {
      name: "leave-v1",
      storage: createJSONStorage(() => zustandStorage),
      partialize: ({ requests, longLeaveDays, details, lastSyncAt }) => ({ requests, longLeaveDays, details, lastSyncAt }),
    },
  ),
);
