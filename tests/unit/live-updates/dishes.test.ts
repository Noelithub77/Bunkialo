import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import { MESS_MENU } from "@/data/mess";
import { dishPhoto, mealHighlights } from "@/utils/live-updates/dishes";

const lunch = (...items: string[]) => mealHighlights({ type: "lunch", items });

test("the main curry leads, though the menu starts with rice and roti", () => {
  expect(lunch("Rice", "Roti", "Vegetable Raita", "Paneer Butter masala", "Chicken masala curry", "Salad"))
    .toEqual({ dish: "Chicken masala curry", sides: ["Paneer Butter masala"] });
  expect(lunch("Kerala rice", "Roti", "Beans Poriyal", "Parippu dal", "Rasam")).toEqual({ dish: "Parippu dal", sides: ["Beans Poriyal"] });
});

test("biryani leads over its own gravy", () => {
  expect(lunch("Chicken Gravy", "Paneer Biryani", "Chicken Biryani", "Papad").dish).toBe("Chicken Biryani");
});

test("every weekday lunch has a photo, and every photo is shipped", () => {
  const photos = MESS_MENU.filter(({ day }) => day % 6 !== 0)
    .flatMap(({ meals }) => meals.filter(({ type }) => type === "lunch"))
    .map((meal) => dishPhoto(mealHighlights(meal).dish));
  for (const photo of photos) {
    expect(photo).toBeDefined();
    expect(existsSync(`modules/live-updates/android/src/main/assets/meals/${photo}.webp`)).toBe(true);
  }
});
