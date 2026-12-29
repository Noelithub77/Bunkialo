import { checkAttendanceSession } from "@/services/auth/attendance-auth";
import { refreshAuthSession } from "@/services/auth/lms-auth";
import type { Approval, AssistantConnection, ConnectRequest } from "../../shared/assistant";

/** Calls the assistant routes, signing in again with the saved accounts when the browser session has lapsed. */
async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const send = () => fetch(`/api/mcp${path}`, { credentials: "same-origin", ...init });
  let response = await send();
  if (response.status === 401 && await refreshAuthSession()) {
    await checkAttendanceSession();
    response = await send();
  }
  if (response.status === 204) return undefined as T;
  const body = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? "Something went wrong. Try again.");
  return body;
}

export const getConnectRequest = (query: string) => call<ConnectRequest>(`/connect${query}`);

export const answerConnect = (query: string, allow: boolean) => call<{ redirectTo: string }>("/connect", {
  body: JSON.stringify({ allow, query }),
  headers: { "Content-Type": "application/json" },
  method: "POST",
});

export const getConnections = () => call<AssistantConnection[]>("/connections");
export const disconnect = (id: string) => call<void>(`/connections/${encodeURIComponent(id)}`, { method: "DELETE" });

export const getApproval = (id: string) => call<Approval>(`/approvals/${encodeURIComponent(id)}`);

/** Opens one of the assistant's files, before anything is sent. */
export const approvalFileUrl = (id: string, index: number) => `/api/mcp/approvals/${encodeURIComponent(id)}/files/${index}`;

export function decideApproval(id: string, approve: boolean, files: File[] = []) {
  const body = new FormData();
  body.set("approve", approve ? "yes" : "no");
  for (const file of files) body.append("files", file);
  return call<Approval>(`/approvals/${encodeURIComponent(id)}`, { body, method: "POST" });
}
