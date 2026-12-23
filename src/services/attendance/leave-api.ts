import type { LeaveDraft, LeavePage } from "@/types";
import { mobileNumber } from "@/utils/leave";
import { isAxiosError } from "axios";
import { attendanceClient } from "./attendance-api";
import { leavePageSchema } from "./leave-schemas";

const LEAVES = "/api/students/me/leaves";
// The client resends failed requests. A leave must never be sent twice.
const ONCE = { "axios-retry": { retries: 0 } };

export async function getLeaves(): Promise<LeavePage> {
  return leavePageSchema.parse((await attendanceClient.get(LEAVES)).data);
}

export async function createLeave(draft: LeaveDraft, dates: { fromDate: string; toDate: string }): Promise<void> {
  await attendanceClient.post(LEAVES, {
    ...dates,
    intendedExitAt: new Date(draft.exitAt).toISOString(),
    intendedReturnAt: new Date(draft.returnAt).toISOString(),
    reason: draft.reason.trim(),
    destinationAddress: draft.destination.trim(),
    contactNumber: mobileNumber(draft.phone) ?? draft.phone.trim(),
  }, ONCE);
}

export async function withdrawLeave(id: string, reason: string): Promise<void> {
  await attendanceClient.post(`${LEAVES}/${encodeURIComponent(id)}/withdraw`, { reason: reason.trim() }, ONCE);
}

/** The portal's own code for a refused request. Undefined when no clear answer came back. */
export function refusalCode(error: unknown): string | undefined {
  if (!isAxiosError(error) || !error.response || error.response.status >= 500) return undefined;
  const body: unknown = error.response.data;
  const code = typeof body === "object" && body !== null && "error" in body ? body.error : undefined;
  return typeof code === "string" ? code : "unknown";
}
