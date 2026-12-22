import type { Meal } from "@/data/mess";

const PLAIN = /^(kerala rice|rice|roti|bread.*|jam|butter|milk|tea|coffee|curd|salad|onions|lemons|fried chillies|papad|chips|kondattam|rasam|boiled egg)$|^(drink|fruit|sweet):|raita|chutney|podi|puliyinchi|pulusu|pulissery|chammanthi/i;

/** Lower comes first: biryani, chicken and egg, the main curry, paneer beside it, dal, then dry sides. */
function rank(item: string): number {
  if (PLAIN.test(item)) return 6;
  if (/biryani/i.test(item)) return /chicken|mutton|egg/i.test(item) ? 0 : 1;
  if (/chicken|mutton|fish|egg/i.test(item)) return 1;
  if (/paneer/i.test(item)) return 2;
  if (/curry|gravy|masala|rajma|soya|matar/i.test(item)) return 3;
  return /\bdal\b|pappu|sambar/i.test(item) ? 4 : 5;
}

const nameOf = (item: string) => item.replace(/^\w+: /, "").replace(/ \(.*\)$/, "");

/**
 * The dish people look for, and up to two beside it. Rice and roti come with almost every plate, so
 * they are left out. Breakfast and snacks list their own main dish first.
 */
export function mealHighlights({ type, items }: Pick<Meal, "type" | "items">): { dish: string; sides: string[] } {
  const ranked = type === "lunch" || type === "dinner"
    ? [...items].sort((a, b) => rank(a) - rank(b))
    : items;
  const [dish = "", ...others] = ranked;
  return { dish: nameOf(dish), sides: others.filter((item) => rank(item) < 6).slice(0, 2).map(nameOf) };
}

// Each name is a file in modules/live-updates/android/src/main/assets/meals.
const PHOTOS: [RegExp, string][] = [
  [/biryani/i, "biryani"],
  [/chicken.*(roast|65|fry|dry|tikka)/i, "chicken-roast"],
  [/chicken/i, "chicken-curry"],
  [/\bdal\b|pappu|sambar/i, "dal"],
  [/curry|gravy|masala|rajma|soya|paneer|matar/i, "curry"],
];

/** The photo that suits a dish, or nothing when none does. */
export const dishPhoto = (dish: string) => PHOTOS.find(([name]) => name.test(dish))?.[1];
