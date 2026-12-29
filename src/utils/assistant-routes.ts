/** Web pages for AI assistants. Both need the student's sign-in and must be found again after it. */
export const CONNECT_ROUTE = "/connect";
export const isAssistantRoute = (path: string) => path === CONNECT_ROUTE || path.startsWith("/approve/");

/** A `returnTo` value may only lead to these pages, never to another site. */
export const isAssistantReturn = (returnTo: string) => isAssistantRoute(returnTo.split("?", 1)[0]);
