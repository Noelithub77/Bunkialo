import type { DesktopDirectory } from "./desktop/desktop-directory";
import type { DailyBudget } from "./mcp/daily-budget";
import type { McpStudent } from "./mcp/student-object";
import type { UserSession } from "./session-object";

export type WorkerBindings = Omit<Env, "USER_SESSION" | "DESKTOP_DIRECTORY" | "MCP_BUDGET" | "MCP_STUDENT"> & {
  USER_SESSION: DurableObjectNamespace<UserSession>;
  MCP_BUDGET: DurableObjectNamespace<DailyBudget>;
  MCP_STUDENT: DurableObjectNamespace<McpStudent>;
  DESKTOP_DIRECTORY: DurableObjectNamespace<DesktopDirectory>;
};
