import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import { MESS_MENU } from "@/data/mess";
import { dishPhoto, mealHighlights } from "@/utils/dishes";

const lunch = (...items: string[]) => mealHighlights({ type: "lunch", items });

test("the main curry leads, though the menu starts with rice and roti", () => {
  expect(lunch("Rice", "Roti", "Vegetable Raita", "Paneer Butter masala", "Chicken masala curry", "Salad"))
    .toEqual({ dish: "Chicken masala curry", sides: ["Paneer Butter masala"] });
  expect(lunch("Kerala rice", "Roti", "Beans Poriyal", "Parippu dal", "Rasam")).toEqual({ dish: "Parippu dal", sides: ["Beans Poriyal"] });
});

test("biryani leads over its own gravy", () => {
  expect(lunch("Chicken Gravy", "Paneer Biryani", "Chicken Biryani", "Papad").dish).toBe("Chicken Biryani");
});

test("a snack that shares words with a curry keeps its own photo", () => {
  expect(["Masala Puri Chaat", "Pazhampuri", "Masala Idli", "Vada Pav"].map(dishPhoto)).toEqual(["chaat", "pazhampuri", "idli", "vada-pav"]);
});

test("every lead dish except sweetcorn has a photo that is shipped", () => {
  for (const meal of MESS_MENU.flatMap(({ meals }) => meals)) {
    const { dish } = mealHighlights(meal);
    if (dish === "Sweetcorn") continue;
    const photo = dishPhoto(dish);
    expect(photo, dish).toBeDefined();
    expect(existsSync(`src/assets/meals/${photo}.webp`), dish).toBe(true);
  }
});
