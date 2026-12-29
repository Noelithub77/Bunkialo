export interface AutopilotSettings {
  enabled: boolean;
  /** How long before the first class the alarm rings. */
  leadMinutes: number;
  vibrateAfterBreaks: boolean;
  quietInClass: boolean;
  /** The one morning (YYYY-MM-DD) the student chose to sleep in. */
  skippedDate: string | null;
}

/** What the phone does on its own. Times are epoch milliseconds. Mirrored by AutopilotPlan.kt. */
export type AutopilotMoment =
  | { kind: "wake" | "nudge"; at: number; start: number; title: string; detail: string }
  | { kind: "quiet"; at: number; until: number };

export interface NextMorning {
  date: string;
  /** When the first class starts. */
  start: number;
}
