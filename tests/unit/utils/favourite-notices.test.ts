import { expect, test } from "vitest";
import { ACADEMIC_TERMS } from "@/data/acad-cal";
import { MESS_MENU } from "@/data/mess";
import { favouriteNotices } from "@/utils/favourite-notices";

const plan = (now: string, favourites: string[]) => favouriteNotices({
  menus: MESS_MENU, favourites, terms: ACADEMIC_TERMS, now: Date.parse(now), utcOffsetMinutes: 330,
}).map(({ date, title }) => [new Date(date).toISOString(), title]);

test("lunch is announced an hour before and breakfast the evening before", () => {
  // Friday 8 January 2027. Chicken Roast is Friday lunch from 12 pm, Vada Pav Thursday breakfast.
  expect(plan("2027-01-08T10:00:00+05:30", ["Chicken Roast", "Vada Pav"])).toEqual([
    ["2027-01-08T05:30:00.000Z", "Chicken Roast for lunch"],
    ["2027-01-13T15:30:00.000Z", "Vada Pav for breakfast"],
    ["2027-01-15T05:30:00.000Z", "Chicken Roast for lunch"],
  ]);
});

test("a notice whose time has passed is not sent late", () => {
  expect(plan("2027-01-08T11:30:00+05:30", ["Chicken Roast"])).toEqual([["2027-01-15T05:30:00.000Z", "Chicken Roast for lunch"]]);
});

test("the mess is not announced after the term ends", () => {
  expect(plan("2027-06-10T10:00:00+05:30", ["Chicken Roast"])).toEqual([]);
});
