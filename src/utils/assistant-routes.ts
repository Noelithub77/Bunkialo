import { WEB_APP_URL } from "@/constants/links";

/** Web pages for AI assistants. Both need the student's sign-in and must be found again after it. */
export const CONNECT_ROUTE = "/connect";
export const isAssistantRoute = (path: string) => path === CONNECT_ROUTE || path.startsWith("/approve/");

/** A `returnTo` value may only lead to these pages, never to another site. */
export const isAssistantReturn = (returnTo: string) => isAssistantRoute(returnTo.split("?", 1)[0]);

export const MCP_ADDRESS = `${WEB_APP_URL}/mcp`;
/** Opens Claude's own form with Bunkialo filled in. The student still confirms it there. */
export const ADD_TO_CLAUDE_URL =
  `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Bunkialo&connectorUrl=${encodeURIComponent(MCP_ADDRESS)}`;
/** Where ChatGPT adds a custom server. The query keeps iPhones on the website instead of the app. */
export const CHATGPT_PLUGINS_URL = "https://chatgpt.com/plugins?no_universal_links=1";
