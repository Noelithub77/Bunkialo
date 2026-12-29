/** What an AI assistant asks a student to approve. Times are epoch milliseconds. */
export type ApprovalAction =
  | {
      kind: "assignment";
      assignmentId: string;
      name: string;
      course: string;
      dueAt: number | null;
      text: string | null;
      files: { name: string; size: number }[];
      /** Whether the student can add files before sending. */
      acceptsFiles: boolean;
    }
  | {
      kind: "leave";
      exitAt: number;
      returnAt: number;
      fromDate: string;
      toDate: string;
      reason: string;
      destination: string;
      phone: string;
    }
  | { kind: "withdrawLeave"; leaveId: string; exitAt: number; returnAt: number; reason: string };

export type ApprovalState = "waiting" | "sending" | "done" | "failed" | "declined" | "expired";

export interface Approval {
  id: string;
  state: ApprovalState;
  /** What happened, once it is no longer waiting. */
  message: string | null;
  action: ApprovalAction;
}

export interface UploadedFile {
  name: string;
  type: string;
  bytes: ArrayBuffer;
}

/** The app asking for access, as shown on the Allow page. */
export interface ConnectRequest {
  client: string;
  /** Where the student is sent afterwards, such as "claude.ai". */
  destination: string;
}

export interface AssistantConnection {
  id: string;
  client: string;
  connectedAt: number;
}
