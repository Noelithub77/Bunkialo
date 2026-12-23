export type LeaveStatus =
  | "SUBMITTED"
  | "FA_APPROVED" | "WARDEN_APPROVED" | "HOD_APPROVED" | "DEAN_APPROVED" | "APPROVED"
  | "FA_REJECTED" | "WARDEN_REJECTED" | "HOD_REJECTED" | "DEAN_REJECTED"
  | "WITHDRAWN"
  /** A status the portal added after this build. */
  | "OTHER";

export type LeaveReviewer = "advisor" | "warden" | "hod" | "dean";

export interface LeaveReview {
  at: string | null;
  comment: string | null;
}

export interface LeaveDetails {
  reason: string;
  destination: string;
  phone: string;
}

/** A leave request as the attendance portal holds it. */
export interface LeaveRequest extends LeaveDetails {
  id: string;
  /** Day scholars need only their advisor. */
  advisorOnly: boolean;
  fromDate: string; // YYYY-MM-DD
  toDate: string; // YYYY-MM-DD
  /** When the student means to leave campus and be back. */
  exitAt: string | null;
  returnAt: string | null;
  workingDays: number;
  status: LeaveStatus;
  submittedAt: string;
  reviews: Record<LeaveReviewer, LeaveReview>;
  /** Gate scans. */
  exitedAt: string | null;
  returnedAt: string | null;
}

export interface LeavePage {
  /** Leaves with more working days than this also need the HoD and Associate Dean. */
  longLeaveDays: number;
  requests: LeaveRequest[];
}

/** When a student leaves and comes back, in epoch milliseconds. */
export interface LeaveTrip {
  exitAt: number;
  returnAt: number;
}

/** A leave being filled in. */
export type LeaveDraft = LeaveTrip & LeaveDetails;
