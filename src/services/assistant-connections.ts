import { WEB_APP_URL } from "@/constants/links";
import { getCredentials } from "@/services/auth/lms-auth";
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import { APP_SCHEME, signedText } from "../../shared/app-signature";
import type { AssistantConnection } from "../../shared/assistant";

/** Asks the website as this student. The password signs the request and stays on the phone. */
async function call(method: "GET" | "DELETE", path: string): Promise<Response | null> {
  const credentials = await getCredentials();
  if (!credentials) return null;
  const roll = credentials.username.trim().toLowerCase();
  const at = Date.now();
  const signature = bytesToHex(hmac(sha256, utf8ToBytes(credentials.password), utf8ToBytes(signedText(method, path, roll, at))));
  const response = await fetch(`${WEB_APP_URL}${path}`, {
    credentials: "omit",
    headers: { Authorization: `${APP_SCHEME} ${roll}:${at}:${signature}` },
    method,
  });
  if (response.ok) return response;
  // Also the answer when nothing is connected, because the website then knows no login to check.
  if (response.status === 401) return null;
  throw new Error("Could not reach Bunkialo. Try again.");
}

export async function getConnections(): Promise<AssistantConnection[]> {
  const response = await call("GET", "/api/app/connections");
  return response ? await response.json() as AssistantConnection[] : [];
}

export async function disconnect(id: string): Promise<void> {
  if (!(await call("DELETE", `/api/app/connections/${encodeURIComponent(id)}`))) throw new Error("Could not disconnect. Try again.");
}
