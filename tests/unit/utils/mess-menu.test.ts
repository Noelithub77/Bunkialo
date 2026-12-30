import { expect, test } from "vitest";
import { getMenuForDay, getNearbyMeals } from "@/data/mess";

test("once dinner is over, tomorrow's breakfast is up next", () => {
  const { meals, initialIndex, tomorrow } = getNearbyMeals(new Date(2026, 11, 22, 22, 5));
  expect([meals[initialIndex].type, meals, tomorrow]).toEqual(["breakfast", getMenuForDay(3)?.meals, true]);
});
