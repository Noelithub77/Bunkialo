import { DurableObject } from "cloudflare:workers";
import type { WorkerBindings } from "../bindings";

/**
 * How many portal requests all assistants together may still make today. There is one of these, so the monthly
 * cost has a ceiling however many students connect. Students take small shares, which keeps it out of most requests.
 */
export class DailyBudget extends DurableObject<WorkerBindings> {
  take(day: number, wanted: number): number {
    const { kv } = this.ctx.storage;
    const saved = kv.get<{ day: number; used: number }>("today");
    const used = saved?.day === day ? saved.used : 0;
    const granted = Math.max(0, Math.min(wanted, Number(this.env.MCP_DAILY_REQUESTS) - used));
    if (granted) kv.put("today", { day, used: used + granted });
    else console.warn(JSON.stringify({ message: "MCP daily budget is used up" }));
    return granted;
  }
}
