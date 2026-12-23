import type { LeavePage, LeaveRequest, LeaveReviewer, LeaveStatus } from "@/types";
import { expectNullableText, expectNumeric, expectRecord, expectString, makeParser } from "./attendance-schemas";

const STATUSES: ReadonlySet<string> = new Set<LeaveStatus>([
  "SUBMITTED", "FA_APPROVED", "WARDEN_APPROVED", "HOD_APPROVED", "DEAN_APPROVED", "APPROVED",
  "FA_REJECTED", "WARDEN_REJECTED", "HOD_REJECTED", "DEAN_REJECTED", "WITHDRAWN",
]);
const isStatus = (value: string): value is LeaveStatus => STATUSES.has(value);

function parseRequest(value: unknown): LeaveRequest {
  const item = expectRecord(value, "leave request");
  const text = (key: string) => expectString(item[key], `leave ${key}`);
  const optional = (key: string) => expectNullableText(item[key], `leave ${key}`);
  const review = (reviewer: LeaveReviewer) => ({
    at: optional(`${reviewer}ActionAt`),
    comment: optional(`${reviewer}Comment`)?.trim() || null,
  });
  const status = text("status");
  return {
    id: text("id"),
    advisorOnly: item.faOnly === true,
    fromDate: text("fromDate").slice(0, 10),
    toDate: text("toDate").slice(0, 10),
    exitAt: optional("intendedExitAt"),
    returnAt: optional("intendedReturnAt"),
    workingDays: expectNumeric(item.workingDays, "leave workingDays"),
    reason: optional("reason") ?? "",
    destination: optional("destinationAddress") ?? "",
    phone: optional("contactNumber") ?? "",
    status: isStatus(status) ? status : "OTHER",
    submittedAt: text("submittedAt"),
    reviews: { advisor: review("advisor"), warden: review("warden"), hod: review("hod"), dean: review("dean") },
    exitedAt: optional("exitedAt"),
    returnedAt: optional("returnedAt"),
  };
}

export const leavePageSchema = makeParser((value): LeavePage => {
  const page = expectRecord(value, "leave page");
  if (!Array.isArray(page.items)) throw new Error("Expected a list of leave requests");
  return {
    longLeaveDays: expectNumeric(page.hodDeanThresholdDays, "hodDeanThresholdDays"),
    requests: page.items.map(parseRequest).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
  };
});
