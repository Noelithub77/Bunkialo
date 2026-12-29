import { OAuthProvider, getOAuthApi, type OAuthHelpers, type OAuthProviderOptions } from "@cloudflare/workers-oauth-provider";
import type { WorkerBindings } from "../bindings";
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
      return serveMcp(request, { origin, roll, student: env.MCP_STUDENT.getByName(roll) });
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
  refreshTokenTTL: 30 * DAY,
  refreshTokenIdleTTL: 30 * DAY,
  requiredScopes: [SCOPE],
  resourceMetadata: { authorization_servers: [origin], resource: `${origin}${MCP_PATH}`, resource_name: "Bunkialo" },
  scopesSupported: [SCOPE, "offline_access"],
  tokenEndpoint: "/oauth/token",
});

export const isOAuthPath = (path: string): boolean =>
  path === MCP_PATH || path.startsWith("/oauth/") || path.startsWith("/.well-known/");

export const handleOAuth = (request: Request, env: WorkerBindings, ctx: ExecutionContext): Promise<Response> | Response => {
  const url = new URL(request.url);
  // Someone who opens the address in a browser gets the page that explains it.
  if (url.pathname === MCP_PATH && request.method === "GET" && request.headers.get("accept")?.includes("text/html")) {
    return Response.redirect(`${url.origin}${CONNECT_PATH}`, 302);
  }
  return new OAuthProvider(options(url.origin)).fetch(request, env, ctx);
};

export const oauthApi = (origin: string, env: WorkerBindings): OAuthHelpers => getOAuthApi(options(origin), env);
