---
name: bunkialo-mess-menu
description: Update Bunkialo's weekly mess menu, meal times or dish photos. Use when given a new menu (photo, PDF or text), a changed meal time, or a dish that leads the wrong lunch card.
---

# Bunkialo mess menu

`src/data/mess.ts` is the only menu. Everything else reads it:

| Reader | When a change reaches people |
|---|---|
| Phone app: Mess tab, dashboard, widget | next over-the-air update |
| Live lunch card and favourite dish reminders | same update, photos included |
| Laptops (`bunkialo desktop`) | once the change is on GitHub `main` |
| Wear OS app | next watch build, which generates its own copy |

## Steps

1. **Transcribe.** Replace each day's dishes in `MESS_MENU`, Sunday first. Keep the order of the printed menu and copy names as printed, fixing only clear typing mistakes. Done when all 7 days and 4 meals are compared line by line with the source. Ask about anything you cannot read.
2. **Match the notation** below. Meal times live once, in `MEAL_TIMES`.
3. **Check the lead dish.** List what each lunch card will say:

   ```sh
   pnpm exec tsx -e 'import { MESS_MENU } from "./src/data/mess"; import { dishPhoto, mealHighlights } from "./src/utils/dishes"; for (const { day, meals } of MESS_MENU) for (const meal of meals) if (meal.type === "lunch") { const { dish, sides } = mealHighlights(meal); console.log(day, dish, "|", sides.join(", "), "|", dishPhoto(dish)); }'
   ```

   Each line must lead with the dish people would look forward to: biryani, then chicken, then the main curry, then dal. Fix a wrong lead in `src/utils/dishes.ts`, never by reordering the menu. A meal with no photo falls back to text; to give it one, read [`photos.md`](photos.md). Favourites are saved by dish name, so keep an unchanged dish spelled the same.
4. **Test.**

   ```sh
   pnpm exec vitest run tests/unit/live-updates tests/unit/utils/dishes.test.ts
   pnpm run test:widgets
   pnpm run typecheck
   cargo test --manifest-path cli/Cargo.toml
   ```

5. **Deliver.** Commit and push, which updates laptops. Publish to phones as [`AGENTS.md`](../../../AGENTS.md) describes under "Publishing Android updates". Tell the user the watch keeps the old menu until its next build.

## Notation

- `"Drink: Tang"`, `"Fruit: Watermelon"`, `"Sweet: Ada Payasam"`: a prefix marks what goes with the meal, so it never leads the card.
- `"Chicken Roast (dry)"`: a note in brackets shows in the Mess tab and is left off the card.
- Rice, Kerala rice and roti stay in the list. The card skips them because every plate has them.
- Times are 24-hour campus time, `"HH:MM"`.
- Keep the file to plain consts, arrays, objects and `makeDayMenu(day, items)` calls. The laptop app reads the source with a small parser, and the Rust tests fail when it cannot.
