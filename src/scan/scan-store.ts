import type { AssignmentUploadLocalFile } from "@/types";
import { create } from "zustand";

/** Hands a finished scan back to the assignment it was made for. */
export const useScanStore = create<{
  scan: { assignmentId: string; file: AssignmentUploadLocalFile } | null;
}>(() => ({ scan: null }));
