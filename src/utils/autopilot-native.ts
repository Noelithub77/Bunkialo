import { requireOptionalNativeModule } from "expo";

/** Missing on the web and in builds older than the one that added it. */
export default requireOptionalNativeModule<{
  /** Replaces the saved moments (a JSON list of AutopilotMoment) and sets the phone's alarms. */
  setPlan(moments: string): Promise<void>;
  /** Cancels everything, also a snoozed alarm, and removes the Do Not Disturb rule. */
  clear(): Promise<void>;
  /** What the student has allowed in the phone's settings. */
  access(): { quiet: boolean; fullScreen: boolean };
  openQuietSettings(): void;
  openFullScreenSettings(): void;
  /** Shows a made-up moment after 10 seconds, through the same alarms as a real one. */
  showSample(kind: "wake" | "nudge"): Promise<void>;
}>("Autopilot");
