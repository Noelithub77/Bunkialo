import type { DayMenu, Meal } from "@/data/mess";
import type { AcademicTermInfo } from "@/types";
import { clockText, minuteOf } from "./clock";
import { dishName, dishPhoto, type DishPhoto } from "./dishes";

const MINUTE = 60_000;
const DAY = 1440 * MINUTE;
const NOTICE_DAYS = 10;
const LEAD_MINUTES = 60;
/** Breakfast is announced the evening before, at 9 pm. */
const EVENING_MINUTES = 21 * 60;

export interface FavouriteNotice {
  id: string;
  date: number;
  title: string;
  body: string;
  photo?: DishPhoto;
}

const joined = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

function notice(meal: Meal, day: string, midnight: number, favourites: string[]): FavouriteNotice[] {
  const dishes = [...new Set(meal.items.map(dishName))].filter((dish) => favourites.includes(dish));
  if (dishes.length === 0) return [];
  const start = minuteOf(meal.startTime);
  const early = meal.type === "breakfast";
  return [{
    id: `favourite:${day}:${meal.type}:${dishes.join("+")}:${start}`,
    date: midnight + (early ? EVENING_MINUTES - 1440 : start - LEAD_MINUTES) * MINUTE,
    title: `${joined(dishes)} for ${meal.name.toLowerCase()}`,
    body: `${early ? "Tomorrow from" : "From"} ${clockText(start)}`,
    photo: dishes.map(dishPhoto).find(Boolean),
  }];
}

/** Notices for the next days with a favourite dish. The mess is quiet between terms, so those days are left out. */
export function favouriteNotices({ menus, favourites, terms, now, utcOffsetMinutes }: {
  menus: DayMenu[];
  favourites: string[];
  terms: AcademicTermInfo[];
  now: number;
  utcOffsetMinutes: number;
}): FavouriteNotice[] {
  const offset = utcOffsetMinutes * MINUTE;
  const today = Math.floor((now + offset) / DAY) * DAY;
  return Array.from({ length: NOTICE_DAYS }, (_, index) => new Date(today + index * DAY)).flatMap((date) => {
    const day = date.toISOString().slice(0, 10);
    if (!terms.some(({ classes, endDate }) => classes && day >= classes.startsOn && day <= endDate)) return [];
    const meals = menus.find((menu) => menu.day === date.getUTCDay())?.meals ?? [];
    return meals.flatMap((meal) => notice(meal, day, date.getTime() - offset, favourites));
  }).filter(({ date }) => date > now);
}
