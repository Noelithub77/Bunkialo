import { handleRequest } from "./app";
import type { WorkerBindings } from "./bindings";
import { handleOAuth, isOAuthPath } from "./mcp/oauth";

export { DesktopDirectory } from "./desktop/desktop-directory";
export { DailyBudget } from "./mcp/daily-budget";
export { McpStudent } from "./mcp/student-object";
export { UserSession } from "./session-object";

export default {
  fetch: (request, env, ctx) =>
    isOAuthPath(new URL(request.url).pathname) ? handleOAuth(request, env, ctx) : handleRequest(request, env, ctx),
} satisfies ExportedHandler<WorkerBindings>;
