import type { TimetableChange, TimetablePreferences, TimetableState } from "@/types";

export interface TimetableActions {
  setTimetableAccount: (username: string) => void;
  savePreferences: (preferences: TimetablePreferences) => void;
  generateTimetable: () => void;
  clearTimetable: () => void;
  resolveConflict: (
    conflictIndex: number,
    keep: "preferred" | "alternative" | "keep-outlier" | "ignore-outlier",
  ) => void;
  resolveAllPreferred: () => void;
  revertConflictResolution: (conflictId: string) => void;
  clearConflicts: () => void;
}

export type TimetableStoreState = TimetableState & TimetableActions & {
  account: string;
  even2027: TimetablePreferences;
  changeReviews: TimetableChange[];
};
