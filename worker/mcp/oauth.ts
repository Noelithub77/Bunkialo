import { OAuthProvider, getOAuthApi, type OAuthHelpers, type OAuthProviderOptions } from "@cloudflare/workers-oauth-provider";
import type { WorkerBindings } from "../bindings";
import { SESSION_TTL_DAYS } from "../session-object";
import { serveMcp } from "./server";

export const MCP_PATH = "/mcp";
/** The page in the web app where a student allows an assistant. */
export const CONNECT_PATH = "/connect";
export const SCOPE = "campus";
const DAY = 24 * 60 * 60;

/** Kept with a sign-in and handed to every MCP request made with it. */
export type StudentProps = { roll: string };

const options = (origin: string): OAuthProviderOptions<WorkerBindings> => ({
  apiHandler: {
    fetch: (request, env, ctx) => {
      const { roll } = ctx.props as StudentProps;
      return serveMcp(request, { ai: env.AI, origin, roll, student: env.MCP_STUDENT.getByName(roll) });
    },
  },
  apiRoute: MCP_PATH,
  authorizeEndpoint: CONNECT_PATH,
  clientIdMetadataDocumentEnabled: true,
  clientRegistrationEndpoint: "/oauth/register",
  defaultHandler: { fetch: () => Promise.resolve(Response.json({ error: "Not found." }, { status: 404 })) },
  // Desktop apps such as Cursor return through their own address.
  allowPrivateUseRedirectUris: true,
  // A day between renewals keeps storage writes low. Disconnecting still works at once.
  accessTokenTTL: DAY,
  // As long as the saved login lasts. Every use starts this time again.
  refreshTokenTTL: SESSION_TTL_DAYS * DAY,
  refreshTokenIdleTTL: SESSION_TTL_DAYS * DAY,
  requiredScopes: [SCOPE],
  resourceMetadata: { authorization_servers: [origin], resource: `${origin}${MCP_PATH}`, resource_name: "Bunkialo" },
  scopesSupported: [SCOPE, "offline_access"],
  tokenEndpoint: "/oauth/token",
});

export const isOAuthPath = (path: string): boolean =>
  path === MCP_PATH || path.startsWith("/oauth/") || path.startsWith("/.well-known/");

/** Whether this caller asked too much in the last minute. Costs nothing, unlike the token check after it. */
const isTooFast = async (request: Request, env: WorkerBindings): Promise<boolean> => {
  // A token starts with its student and connection, so each assistant is counted by itself.
  const [roll, connection, secret] = (request.headers.get("authorization") ?? "").replace(/^Bearer /i, "").split(":");
  const { success } = secret
    ? await env.MCP_RATE.limit({ key: `${roll}:${connection}` })
    : await env.MCP_SIGN_IN_RATE.limit({ key: request.headers.get("cf-connecting-ip") ?? "unknown" });
  return !success;
};

export const handleOAuth = async (request: Request, env: WorkerBindings, ctx: ExecutionContext): Promise<Response> => {
  const url = new URL(request.url);
  // Someone who opens the address in a browser gets the page that explains it.
  if (url.pathname === MCP_PATH && request.method === "GET" && request.headers.get("accept")?.includes("text/html")) {
    return Response.redirect(`${url.origin}${CONNECT_PATH}`, 302);
  }
  if ((url.pathname === MCP_PATH || url.pathname.startsWith("/oauth/")) && await isTooFast(request, env)) {
    return Response.json({ error: "Too many requests. Wait a minute." }, { headers: { "Retry-After": "60" }, status: 429 });
  }
  return new OAuthProvider(options(url.origin)).fetch(request, env, ctx);
};

export const oauthApi = (origin: string, env: WorkerBindings): OAuthHelpers => getOAuthApi(options(origin), env);
