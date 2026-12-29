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
      /** Files already handed in. */
      current: string[];
      /** Whether those go away. Otherwise only one with the same name does. */
      replace: boolean;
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
  | { kind: "withdrawLeave"; leaveId: string; exitAt: number; returnAt: number; reason: string }
  | { kind: "removeSubmission"; assignmentId: string; name: string; course: string; files: string[] }
  | { kind: "feedback"; feedbackId: string; title: string; rating: number; text: string }
  | { kind: "forumReply"; discussionId: string; postId: string; topic: string; author: string; quote: string; text: string };

export type ApprovalState = "waiting" | "sending" | "done" | "failed" | "declined" | "expired";

export interface Approval {
  id: string;
  state: ApprovalState;
  /** What happened, once it is no longer waiting. */
  message: string | null;
  action: ApprovalAction;
}

/** The preview a chat app shows, with the wording already chosen. */
export interface ApprovalCard {
  id: string;
  state: ApprovalState;
  title: string;
  message: string | null;
  facts: { label: string; text: string }[];
  warning: string | null;
  slide: string;
  refuse: string;
  /** The same request on the website, where files can be opened and added. */
  url: string;
  acceptsFiles: boolean;
  /** Nothing to hand in yet, so the student has to add a file on the website. */
  empty: boolean;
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
