import { Hono } from "hono";
import { APP_SCHEME, SIGNATURE_MS, signedText } from "../../shared/app-signature";
import type { WorkerBindings } from "../bindings";
import { listConnections, removeConnection } from "./connections";
import { oauthApi } from "./oauth";

type RouteEnv = { Bindings: WorkerBindings; Variables: { roll: string } };

/**
 * The Android app's side. It has no session here, so it signs each request with the LMS password, and only the
 * login saved with a connected assistant can check that. Everyone else gets the same refusal.
 */
export const appRoutes = new Hono<RouteEnv>();

appRoutes.use("*", async (context, next) => {
  const refuse = () => context.json({ error: "Nothing is connected." }, 401);
  const { success } = await context.env.MCP_SIGN_IN_RATE.limit({ key: `app:${context.req.header("cf-connecting-ip") ?? "unknown"}` });
  if (!success) return context.json({ error: "Too many requests. Wait a minute." }, 429);
  const [, roll, time, signature] = new RegExp(`^${APP_SCHEME} ([a-z0-9._-]{1,40}):(\\d{13}):([0-9a-f]{64})$`)
    .exec(context.req.header("authorization") ?? "") ?? [];
  if (!signature || Math.abs(Date.now() - Number(time)) > SIGNATURE_MS) return refuse();
  const url = new URL(context.req.url);
  // Without a connection there is no login to check against, so the student's object is left asleep.
  if (!(await listConnections(oauthApi(url.origin, context.env), roll)).length) return refuse();
  const text = signedText(context.req.method, url.pathname, roll, Number(time));
  if (!(await context.env.MCP_STUDENT.getByName(roll).isSignedByStudent(text, signature))) return refuse();
  context.set("roll", roll);
  await next();
});

appRoutes.get("/connections", async (context) =>
  context.json(await listConnections(oauthApi(new URL(context.req.url).origin, context.env), context.var.roll)));

appRoutes.delete("/connections/:id", async (context) => {
  const { roll } = context.var;
  await removeConnection(oauthApi(new URL(context.req.url).origin, context.env), roll, context.req.param("id"), context.env.MCP_STUDENT.getByName(roll));
  return context.body(null, 204);
});
