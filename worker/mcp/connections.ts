import type { OAuthHelpers } from "@cloudflare/workers-oauth-provider";
import type { AssistantConnection } from "../../shared/assistant";
import type { McpStudent } from "./student-object";

export const listConnections = async (api: OAuthHelpers, roll: string): Promise<AssistantConnection[]> =>
  (await api.listUserGrants(roll)).items.map((grant) => ({
    client: (grant.metadata as { client?: string } | undefined)?.client ?? "Assistant",
    connectedAt: grant.createdAt * 1000,
    id: grant.id,
  }));

export const removeConnection = async (
  api: OAuthHelpers, roll: string, id: string, student: DurableObjectStub<McpStudent>,
): Promise<void> => {
  await api.revokeGrant(id, roll);
  // The list can lag behind the deletion. With nobody left, the saved login goes too.
  if (!(await listConnections(api, roll)).some((connection) => connection.id !== id)) await student.logout();
};
