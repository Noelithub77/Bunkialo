import { useAttendanceStore } from "@/stores/attendance-store";
import { useAuthStore } from "@/stores/auth-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useTimetableStore } from "@/stores/timetable-store";
import { useEffect } from "react";

// Resolve the schedule before the timetable tab opens, including on offline launches.
export function useTimetableAccount() {
  const username = useAuthStore((state) => state.isLoggedIn ? state.username : null);
  const attendanceReady = useAttendanceStore((state) => state.hasHydrated);
  const bunkReady = useBunkStore((state) => state.hasHydrated);

  useEffect(() => {
    if (!username || !attendanceReady || !bunkReady) return;
    const bind = () => useTimetableStore.getState().setTimetableAccount(username);
    if (!useTimetableStore.persist.hasHydrated()) {
      return useTimetableStore.persist.onFinishHydration(bind);
    }
    bind();
  }, [username, attendanceReady, bunkReady]);
}
