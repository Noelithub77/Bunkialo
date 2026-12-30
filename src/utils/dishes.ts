import type { Meal } from "@/data/mess";

const PLAIN = /^(kerala rice|rice|roti|chapati|bread.*|jam|butter|milk|tea|coffee|curd|salad|onions|lemons|fried chillies|papad|chips|kondattam.*|rasam|boiled egg)$|^(drink|fruit|sweet):|raita|chutney|podi|puliyinchi|pulusu|pulissery|chammanthi/i;

/** Lower comes first: biryani, chicken and egg, the main curry, paneer beside it, dal, then dry sides. */
function rank(item: string): number {
  if (PLAIN.test(item)) return 6;
  if (/biryani/i.test(item)) return /chicken|mutton|egg/i.test(item) ? 0 : 1;
  if (/chicken|mutton|fish|egg/i.test(item)) return 1;
  if (/paneer/i.test(item)) return 2;
  if (/curry|gravy|masala|rajma|soya|matar|avial|kuruma|kanji/i.test(item)) return 3;
  return /\bdal\b|pappu|sambar/i.test(item) ? 4 : 5;
}

/** A dish without its "Drink:" prefix or bracketed note. */
export const dishName = (item: string) => item.replace(/^\w+: /, "").replace(/ \(.*\)$/, "");

/**
 * The dish people look for, and up to two beside it. Rice and roti come with almost every plate, so
 * they are left out. Breakfast and snacks list their own main dish first.
 */
export function mealHighlights({ type, items }: Pick<Meal, "type" | "items">): { dish: string; sides: string[] } {
  const ranked = type === "lunch" || type === "dinner"
    ? [...items].sort((a, b) => rank(a) - rank(b))
    : items;
  const [dish = "", ...others] = ranked;
  return { dish: dishName(dish), sides: others.filter((item) => rank(item) < 6).slice(0, 2).map(dishName) };
}

/** Rice, milk, chutneys and the like, which nobody waits for. */
export const isPlainItem = (item: string) => PLAIN.test(item);

const PHOTOS = [
  [/biryani/i, "biryani"],
  [/butter chicken/i, "butter-chicken"],
  [/chilli chicken/i, "chilli-chicken"],
  [/chicken.*(roast|65|fry|dry|tikka)/i, "chicken-roast"],
  [/chicken/i, "chicken-curry"],
  [/pav bhaji/i, "pav-bhaji"],
  [/vada pav/i, "vada-pav"],
  [/dosa|pesarattu/i, "dosa"],
  [/idl[iy]/i, "idli"],
  [/samosa/i, "samosa"],
  [/pazham/i, "pazhampuri"],
  [/chaat|bhel/i, "chaat"],
  [/puri masala/i, "puri"],
  [/bonda/i, "bonda"],
  [/upma|poha/i, "poha"],
  [/kanji/i, "kanji"],
  [/aloo roast/i, "aloo-roast"],
  [/\bbun\b/i, "bun"],
  [/naan/i, "naan"],
  [/fried rice/i, "fried-rice"],
  [/sweet ?corn/i, "sweetcorn"],
  [/\bdal\b|pappu|sambar/i, "dal"],
  [/chole|channa|kadala/i, "chole"],
  [/kuruma/i, "kurma"],
  [/avial|thoran|mezhukku/i, "sadya"],
  [/curry|gravy|masala|rajma|soya|paneer|matar/i, "curry"],
] as const satisfies readonly (readonly [RegExp, string])[];

/** Each name is a file in src/assets/meals. */
export type DishPhoto = (typeof PHOTOS)[number][1];

/** The photo that suits a dish, or nothing when none does. */
export const dishPhoto = (dish: string): DishPhoto | undefined => PHOTOS.find(([name]) => name.test(dish))?.[1];
