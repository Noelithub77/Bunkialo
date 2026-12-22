import { expect, test, vi } from "vitest";
import type { LiveCardKind } from "@/types";
import type { LiveSample } from "@/utils/live-updates/samples";

vi.mock("@/constants/theme", () => ({ Colors: { dark: {}, light: {} } }));

const { sampleCards } = await import("@/utils/live-updates/samples");

test.each<[LiveSample, LiveCardKind[]]>([
  ["class", ["class"]], ["marked", ["class"]], ["lunch", ["class", "meal"]],
  ["walk", ["walk"]], ["morning", ["morning"]], ["countdown", ["deadline"]],
])("the %s test shows its cards at once and clears itself", (sample, kinds) => {
  const now = Date.parse("2027-02-01T23:58:00+05:30");
  const cards = sampleCards(sample, now);
  expect(cards.map(({ kind }) => kind).sort()).toEqual([...kinds].sort());
  for (const card of cards) {
    expect(card.from).toBeLessThanOrEqual(now);
    expect(card.end - now).toBeGreaterThan(2 * 60_000);
    expect(card.end - now).toBeLessThanOrEqual(20 * 60_000);
  }
});
