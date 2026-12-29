import { useAutopilotStore } from "@/stores/autopilot-store";
import { buildAutopilotPlan } from "@/utils/autopilot";
import Autopilot from "@/utils/autopilot-native";
import { CLASS_STORES, classSource, isSignedOut, loadStores } from "./class-source";

/** Hands the phone its next two weeks of alarms. Safe to call in the background. */
export async function syncAutopilot(): Promise<void> {
  if (!Autopilot) return;
  await loadStores([useAutopilotStore, ...CLASS_STORES]);
  const settings = useAutopilotStore.getState();
  if (!settings.enabled || isSignedOut()) return Autopilot.clear();
  await Autopilot.setPlan(JSON.stringify(buildAutopilotPlan({ ...classSource(), now: Date.now() }, settings)));
}
