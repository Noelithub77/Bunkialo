import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { ApprovalAction } from "../../shared/assistant";
import type { McpStudent, StoredFile } from "./student-object";

export interface Caller {
  ai: Ai | undefined;
  origin: string;
  roll: string;
  student: DurableObjectStub<McpStudent>;
}

/** What each group of tools is given. */
export interface ToolContext extends Caller {
  /** Saves something to send and answers with the link where the student confirms it. */
  askStudent: (action: ApprovalAction, files?: StoredFile[]) => Promise<ReturnType<typeof answer>>;
  server: McpServer;
}

export const answer = (value: unknown) => ({ content: [{ text: JSON.stringify(value), type: "text" as const }] });
/** Chat apps run these without asking. A missing destructiveHint counts as destructive, so it is spelled out. */
export const READ = { destructiveHint: false, idempotentHint: true, openWorldHint: false, readOnlyHint: true };
export const SENDS = { destructiveHint: true, idempotentHint: false, openWorldHint: true, readOnlyHint: false };

export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("YYYY-MM-DD");
export const moment = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).describe("Campus time, YYYY-MM-DDTHH:MM");
export const numericId = z.string().regex(/^\d+$/);

/** An answer from a college portal. A page that changed gives a sentence, not a list of schema errors. */
export const parsed = <T>(schema: { parse(value: unknown): T }, text: string): T => {
  try {
    return schema.parse(JSON.parse(text));
  } catch (error) {
    console.error(JSON.stringify({ error: error instanceof Error ? error.message.slice(0, 500) : "Unknown error", message: "MCP portal answer not understood" }));
    throw new Error("The college portal gave an answer Bunkialo does not understand. Try again later.", { cause: error });
  }
};
