import { AuthorizationError } from "@cloudflare/workers-oauth-provider";
import { Hono } from "hono";
import { z } from "zod";
import type { AssistantConnection, ConnectRequest, UploadedFile } from "../../shared/assistant";
import type { WorkerBindings } from "../bindings";
import { readJson } from "../security/validation";
import type { AssistantLogin, UserSession } from "../session-object";
import { CONNECT_PATH, oauthApi, SCOPE, type StudentProps } from "./oauth";
import type { McpStudent } from "./student-object";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const connectSchema = z.object({ allow: z.boolean(), query: z.string().max(8192) });

type RouteEnv = {
  Bindings: WorkerBindings;
  Variables: { login: AssistantLogin; roll: string; session: DurableObjectStub<UserSession>; student: DurableObjectStub<McpStudent> };
};

/** "claude.ai", "This computer" or the scheme of a desktop app. */
const destinationOf = (redirectUri: string): string => {
  const url = new URL(redirectUri);
  if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return "This computer";
  return url.protocol === "https:" ? url.hostname : url.protocol.slice(0, -1);
};

/** The website's side of the MCP server. Every route needs the student's own signed-in browser. */
export const assistantRoutes = new Hono<RouteEnv>();

assistantRoutes.use("*", async (context, next) => {
  const login = await context.var.session.getAssistantLogin();
  if (!login) return context.json({ error: "Sign in to Bunkialo first." }, 401);
  const roll = login.lms.username.trim().toLowerCase();
  context.set("login", login);
  context.set("roll", roll);
  context.set("student", context.env.MCP_STUDENT.getByName(roll));
  await next();
});

const readRequest = async (origin: string, env: WorkerBindings, query: string) => {
  const api = oauthApi(origin, env);
  const request = await api.parseAuthRequest(new Request(new URL(`${CONNECT_PATH}${query}`, origin)));
  const client = await api.lookupClient(request.clientId);
  return { api, client: client?.clientName?.slice(0, 60) || destinationOf(request.redirectUri), request };
};

assistantRoutes.get("/connect", async (context) => {
  const url = new URL(context.req.url);
  try {
    const { client, request } = await readRequest(url.origin, context.env, url.search);
    return context.json({ client, destination: destinationOf(request.redirectUri) } satisfies ConnectRequest);
  } catch (error) {
    if (error instanceof AuthorizationError) return context.json({ error: error.description }, 400);
    throw error;
  }
});

assistantRoutes.post("/connect", async (context) => {
  const body = connectSchema.safeParse(await readJson(context.req.raw));
  if (!body.success) return context.json({ error: "Invalid request." }, 400);
  try {
    const { origin } = new URL(context.req.url);
    const { api, client, request } = await readRequest(origin, context.env, body.data.query);
    if (!body.data.allow) {
      const back = new URL(request.redirectUri);
      back.searchParams.set("error", "access_denied");
      if (request.state) back.searchParams.set("state", request.state);
      return context.json({ redirectTo: back.toString() });
    }
    const { login, roll, student } = context.var;
    await student.adoptLogin(login);
    const { redirectTo } = await api.completeAuthorization({
      metadata: { client },
      props: { roll } satisfies StudentProps,
      request,
      scope: request.scope.length ? request.scope.filter((scope) => scope === SCOPE || scope === "offline_access") : [SCOPE],
      userId: roll,
    });
    return context.json({ redirectTo });
  } catch (error) {
    if (error instanceof AuthorizationError) return context.json({ error: error.description }, 400);
    throw error;
  }
});

assistantRoutes.get("/connections", async (context) => {
  const { items } = await oauthApi(new URL(context.req.url).origin, context.env).listUserGrants(context.var.roll);
  return context.json(items.map((grant): AssistantConnection => ({
    client: (grant.metadata as { client?: string } | undefined)?.client ?? "Assistant",
    connectedAt: grant.createdAt * 1000,
    id: grant.id,
  })));
});

assistantRoutes.delete("/connections/:id", async (context) => {
  const { roll, student } = context.var;
  const api = oauthApi(new URL(context.req.url).origin, context.env);
  const id = context.req.param("id");
  await api.revokeGrant(id, roll);
  // The list can lag behind the deletion. With nobody left, the saved login goes too.
  const { items } = await api.listUserGrants(roll);
  if (!items.some((grant) => grant.id !== id)) await student.logout();
  return context.body(null, 204);
});

assistantRoutes.get("/approvals/:id", async (context) => {
  const approval = await context.var.student.getApproval(context.req.param("id"));
  return approval ? context.json(approval) : context.json({ error: "This request no longer exists." }, 404);
});

/** Types a browser only shows. Anything else, such as a web page, could act as the student on this address. */
const SHOWN: Readonly<Record<string, string>> = {
  gif: "image/gif", jpeg: "image/jpeg", jpg: "image/jpeg", pdf: "application/pdf", png: "image/png", webp: "image/webp",
};
const PLAIN = new Set(["c", "cpp", "csv", "html", "java", "js", "json", "md", "py", "sql", "txt", "xml"]);

assistantRoutes.get("/approvals/:id/files/:index", async (context) => {
  const file = await context.var.student.getApprovalFile(context.req.param("id"), Number(context.req.param("index")));
  if (!file) return context.json({ error: "This file no longer exists." }, 404);
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const type = SHOWN[extension] ?? (PLAIN.has(extension) || file.type === "text/plain" ? "text/plain; charset=utf-8" : null);
  return new Response(file.bytes, {
    headers: {
      "Cache-Control": "no-store",
      "Content-Disposition": `${type ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "Content-Type": type ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    },
  });
});

assistantRoutes.post("/approvals/:id", async (context) => {
  if (Number(context.req.header("content-length") ?? "0") > MAX_UPLOAD_BYTES) {
    return context.json({ error: "Keep the files under 25 MB." }, 413);
  }
  const form = await context.req.parseBody({ all: true });
  const files: UploadedFile[] = [];
  for (const file of [form.files ?? []].flat()) {
    if (typeof file === "string") continue;
    files.push({ bytes: await file.arrayBuffer(), name: file.name, type: file.type || "application/octet-stream" });
  }
  const approval = await context.var.student.decide(context.req.param("id"), form.approve === "yes", files);
  return approval ? context.json(approval) : context.json({ error: "This request no longer exists." }, 404);
});
