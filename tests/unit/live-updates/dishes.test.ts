import { expect, test } from "vitest";
import { dishIcon } from "@/utils/live-updates/dish-icons";
import { mealSummary } from "@/utils/live-updates/dishes";

test("the dish people look for leads, though the menu starts with rice and roti", () => {
  expect(mealSummary(["Rice", "Kerala rice", "Roti", "Paneer Butter masala", "Chicken masala curry", "Vegetable Raita", "Salad", "Drink: Tang"]))
    .toEqual({ dish: "Chicken masala curry", sides: "With paneer butter masala, vegetable raita, rice and roti" });
});

test("a plain egg or dal never outranks a cooked dish", () => {
  expect(mealSummary(["Rice", "Roti", "Boiled Egg", "Dal", "Beetroot Thoran"]).dish).toBe("Beetroot Thoran");
});

test("a snack leaves out the bread's jam and butter", () => {
  expect(mealSummary(["Pazhampuri", "Bread", "Jam", "Butter", "Tea", "Milk"]))
    .toEqual({ dish: "Pazhampuri", sides: "With tea and bread" });
});

test("pazhampuri is not drawn as a puri", () => {
  expect(dishIcon("Pazhampuri")).not.toEqual(dishIcon("Puri Masala"));
});
