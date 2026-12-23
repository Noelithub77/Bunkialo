import { faculties } from "@/data/faculty";
import { hostelGroups } from "@/data/hostels";
import { getContacts } from "@/services/attendance/contacts-api";
import type { PortalContacts } from "@/types";
import { hostelGroupOf } from "@/utils/portal-contacts";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useAttendanceStore } from "./attendance-store";
import { useHostelPreferenceStore } from "./hostel-preference-store";
import { zustandStorage } from "./storage";

/** Advisors and wardens change about once a semester. */
const STALE_MS = 7 * 24 * 60 * 60_000;

interface PortalContactsState {
  contacts: PortalContacts | null;
  lastSyncAt: number | null;
  load: () => Promise<void>;
  clear: () => void;
}

const EMPTY = { contacts: null, lastSyncAt: null };
let loading = false;
// A slow answer for one account must not land after signing in to another.
let session = 0;

export const usePortalContactsStore = create<PortalContactsState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      load: async () => {
        const { contacts: before, lastSyncAt } = get();
        // Without a synced attendance the portal is not signed in.
        if (loading || useAttendanceStore.getState().lastSyncTime === null) return;
        if (lastSyncAt !== null && Date.now() - lastSyncAt < STALE_MS) return;
        const asked = session;
        loading = true;
        try {
          const contacts = await getContacts();
          if (asked !== session) return;
          set({ contacts, lastSyncAt: Date.now() });
          // The first answer and a later move pick the hostel, so one picked by hand after that stays.
          const group = hostelGroupOf(contacts, hostelGroups, faculties);
          if (group && (!before || contacts.hostel?.code !== before.hostel?.code)) useHostelPreferenceStore.getState().selectHostel(group.id);
        } catch (error) {
          console.warn("Portal contacts failed", error);
        } finally {
          loading = false;
        }
      },
      clear: () => {
        session += 1;
        set(EMPTY);
      },
    }),
    {
      name: "portal-contacts-v1",
      storage: createJSONStorage(() => zustandStorage),
      partialize: ({ contacts, lastSyncAt }) => ({ contacts, lastSyncAt }),
    },
  ),
);
