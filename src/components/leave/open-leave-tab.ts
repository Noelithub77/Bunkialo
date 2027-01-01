import { useAttendanceUIStore } from "@/stores/attendance-ui-store";
import { router } from "expo-router";

/** Opens the Leave part of Bunks. */
export function openLeaveTab() {
  useAttendanceUIStore.getState().setActiveTab("leave");
  router.push("/(tabs)/attendance");
}
