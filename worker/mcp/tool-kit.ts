import type { CallToolResult, McpServer, StandardSchemaWithJSON } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { ApprovalAction } from "../../shared/assistant";
import type { McpStudent, StoredFile } from "./student-object";
import { told } from "./telling";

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
  /** Registers a tool that only reads, which `look_up` can then run beside others. */
  reads: Reads;
  server: McpServer;
}

/** For the card and for what waits for the student, which other code reads. */
export const answer = (value: unknown) => ({ content: [{ text: JSON.stringify(value), type: "text" as const }] });
/** For the assistant alone, in few words. */
export const tell = (value: Record<string, unknown>) => ({ content: [{ text: told(value), type: "text" as const }] });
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

/** Limits only this server needs to know. It still holds to them. */
const UNSAID = new Set(["$schema", "exclusiveMinimum", "maxLength", "minLength", "propertyNames"]);
const plainer = (schema: unknown): unknown => {
  if (Array.isArray(schema)) return schema.map(plainer);
  if (typeof schema !== "object" || schema === null) return schema;
  return Object.fromEntries(Object.entries(schema).filter(([name, value]) =>
    !UNSAID.has(name) && !(name === "additionalProperties" && value === false) && !(name === "maximum" && value === Number.MAX_SAFE_INTEGER) && !(name === "minimum" && value === Number.MIN_SAFE_INTEGER))
    .map(([name, value]) => [name, plainer(value)]));
};

/** The same checks, told to assistants in fewer words: every conversation carries them. */
export const lean = <Shape extends z.ZodRawShape>(schema: z.ZodObject<Shape>): StandardSchemaWithJSON<z.input<z.ZodObject<Shape>>, z.output<z.ZodObject<Shape>>> => {
  const standard = schema["~standard"];
  const input = () => Object.fromEntries(Object.entries(z.toJSONSchema(schema, { io: "input" })).filter(([name]) => !UNSAID.has(name)).map(([name, value]) => [name, plainer(value)]));
  return { "~standard": { jsonSchema: { input, output: input }, validate: standard.validate, vendor: standard.vendor, version: standard.version } };
};

type Read = (given: Record<string, unknown>) => Promise<CallToolResult>;
export type Reads = <Shape extends z.ZodRawShape>(
  name: string,
  config: { description: string; inputSchema?: z.ZodObject<Shape> },
  run: (given: z.output<z.ZodObject<Shape>>) => CallToolResult | Promise<CallToolResult>,
) => void;

export function readingTools(server: McpServer): { addLookUp: () => void; reads: Reads } {
  const known = new Map<string, Read>();
  const reads: Reads = (name, { description, inputSchema }, run) => {
    // Every tool takes an object, so one without arguments is told when it is given some.
    const schema = inputSchema ?? z.object({});
    known.set(name, async (given) => {
      const { data, error } = schema.strict().safeParse(given);
      if (error) return tell({ error: error.issues.map(({ message, path }) => [path.join("."), message].filter(Boolean).join(": ")).join("; ") });
      return run(data as Parameters<typeof run>[0]);
    });
    server.registerTool(name, { annotations: READ, description, inputSchema: lean(schema) }, (given) => run(given as Parameters<typeof run>[0]));
  };
  const runOne = async (tool: string, given: Record<string, unknown>): Promise<CallToolResult["content"]> => {
    const run = known.get(tool);
    if (!run) return tell({ error: `There is no reading tool ${JSON.stringify(tool)}.` }).content;
    try {
      return (await run(given)).content;
    } catch (error) {
      return tell({ error: error instanceof Error ? error.message : "It could not be read." }).content;
    }
  };
  const addLookUp = () => server.registerTool("look_up", {
    annotations: READ,
    description: "Run any number of reading tools at once and get all their answers together, which saves a turn for each. Use it whenever more than one is needed and none waits on another. One that fails leaves the others.",
    inputSchema: lean(z.object({
      lookups: z.array(z.object({ tool: z.string() }).catchall(z.unknown())).min(1).describe("Each has the tool's name as tool, and that tool's own arguments beside it."),
    })),
  }, async ({ lookups }) => {
    const asked = new Map<string, number>();
    const answers = await Promise.all(lookups.map(({ tool, ...given }, index) => {
      const key = JSON.stringify([tool, given]);
      const before = asked.get(key);
      if (before !== undefined) return [{ text: `Same as ${before + 1}.`, type: "text" as const }];
      asked.set(key, index);
      return runOne(tool, given);
    }));
    const content: CallToolResult["content"] = [];
    // Text runs on in one part. A picture or file stands between.
    const write = (text: string) => {
      const last = content.at(-1);
      if (last?.type === "text") last.text += text;
      else content.push({ text: text.trimStart(), type: "text" });
    };
    answers.forEach((parts, index) => {
      write(`\n\n== ${index + 1} ${lookups[index].tool.slice(0, 40).replace(/\s+/g, " ")} ==`);
      for (const part of parts) {
        if (part.type === "text") write(`\n${part.text}`);
        else content.push(part);
      }
    });
    return { content };
  });
  return { addLookUp, reads };
}
