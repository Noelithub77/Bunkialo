import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Approval, ApprovalCard } from "../../shared/assistant";
import { earlierFiles, factsOf, OUTCOME, QUESTION, refuseLabel, SLIDE, WARNING } from "../../src/utils/approval-words";
import page from "./confirm-card.html";
import { IST } from "./time";
import { answer, type Caller, READ, SENDS } from "./tool-kit";

const URI = "ui://bunkialo/confirm.html";
const MIME = "text/html;profile=mcp-app";
/** Shows the confirm card with a tool's answer. The flat key is the older spelling some chat apps still read. */
export const CARD = { ui: { resourceUri: URI }, "ui/resourceUri": URI };
/** Chat apps keep these from the assistant. The key makes sure of it. */
const FOR_CARD = { ui: { visibility: ["app"] } };

const cardOf = ({ action, id, message, state }: Approval, origin: string): ApprovalCard => {
  const files = action.kind === "assignment" ? action.files.map(({ name }) => name) : [];
  return {
    acceptsFiles: action.kind === "assignment" && action.acceptsFiles,
    empty: action.kind === "assignment" && !action.text && files.length === 0,
    facts: [
      ...factsOf(action, IST), ...files.map((text) => ({ label: "File", text })), ...earlierFiles(action, files),
    // The label stands beside the text here, so "Due" is not said twice.
    ].map(({ label, text }) => ({ label, text: text.startsWith(`${label} `) ? text.slice(label.length + 1) : text })),
    id,
    message,
    refuse: refuseLabel(action),
    slide: SLIDE[action.kind],
    state,
    title: state === "waiting" ? QUESTION[action.kind] : OUTCOME[state],
    url: `${origin}/approve/${id}`,
    warning: WARNING[action.kind] ?? null,
  };
};

/** The preview with its slide, shown inside chat apps that support MCP Apps. Others keep using the link. */
export function addConfirmCard({ origin, server, student }: Pick<Caller, "origin" | "student"> & { server: McpServer }): void {
  server.registerResource("confirm", URI, { mimeType: MIME, title: "Confirm" }, () => ({
    contents: [{
      _meta: { ui: { csp: { resourceDomains: [origin] }, prefersBorder: false } },
      mimeType: MIME,
      text: page.replaceAll("%ORIGIN%", origin),
      uri: URI,
    }],
  }));

  server.registerTool("open_confirmation", {
    _meta: FOR_CARD,
    annotations: READ,
    description: "Used by the Bunkialo card itself. Assistants use check_approval.",
    inputSchema: z.object({ approval_id: z.string() }),
  }, async ({ approval_id }) => {
    const found = await student.openCard(approval_id);
    if (!found) throw new Error("This request no longer exists.");
    return { ...answer(cardOf(found.approval, origin)), _meta: { bunkialoKey: found.key } };
  });

  server.registerTool("answer_confirmation", {
    _meta: FOR_CARD,
    annotations: SENDS,
    description: "Used by the Bunkialo card when the student slides. Assistants cannot use it.",
    inputSchema: z.object({ approval_id: z.string(), approve: z.boolean(), key: z.string() }),
  }, async ({ approval_id, approve, key }) => {
    const approval = await student.decideInCard(approval_id, key, approve);
    if (!approval) throw new Error("This request no longer exists.");
    return answer(cardOf(approval, origin));
  });
}
