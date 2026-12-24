import { expect, test } from "vitest";
import { eventDays } from "@/components/wifix/wifix-event";
import type { WifixEvent } from "@/types";

const at = (day: number, hour: number) => new Date(2026, 7, day, hour).getTime();

test("a problem that repeats fills one row a day, not the whole log", () => {
  const vpn = (time: number): WifixEvent => ({ at: time, event: "vpn" });
  const days = eventDays([vpn(at(4, 11)), vpn(at(4, 10)), { at: at(4, 9), event: "signed-in", by: "portal" }, vpn(at(4, 8)), vpn(at(3, 23))]);
  expect(days.map(({ rows }) => rows.map(({ event, times }) => [event.event, times]))).toEqual([
    [["vpn", 2], ["signed-in", 1], ["vpn", 1]],
    [["vpn", 1]],
  ]);
  expect(days[0]?.rows[0]?.event.at).toBe(at(4, 11));
});

test("an event this version has no words for is left out", () => {
  const events = JSON.parse(`[{"at":${at(4, 9)},"event":"moved-campus"},{"at":${at(4, 8)},"event":"toString"}]`) as WifixEvent[];
  expect(eventDays(events)).toEqual([]);
});
