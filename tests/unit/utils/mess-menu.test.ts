import { expect, test } from "vitest";
import { getNearbyMeals } from "@/data/mess";

test("once dinner is over, tomorrow's breakfast is up next", () => {
  const { meals, initialIndex, tomorrow } = getNearbyMeals(new Date(2026, 11, 22, 22, 5));
  expect([meals[initialIndex].type, meals[initialIndex].items[0], tomorrow]).toEqual(["breakfast", "Idli", true]);
});
