const STAPLE = /^(kerala rice|rice|roti|bread.*|tea|coffee)$/i;
const BESIDE = /^(drink|fruit):|raita|curd|salad|rasam|papad|chips|chutney|podi|kondattam|puliyinchi|chammanthi|boiled egg|dal\b|pappu|sambar|pulusu|pulissery/i;
const GARNISH = /^(onions|lemons|fried chillies|jam|butter|milk)$/i;

/** Lower comes first: meat and egg, paneer, other dishes, what goes beside them, then rice and bread, then garnish. */
function rank(item: string): number {
  if (GARNISH.test(item)) return 5;
  if (STAPLE.test(item)) return 4;
  if (BESIDE.test(item)) return 3;
  if (/chicken|egg|fish|mutton/i.test(item)) return 0;
  return /paneer/i.test(item) ? 1 : 2;
}

const nameOf = (item: string) => item.replace(/^\w+: /, "").replace(/ \(.*\)$/, "");
const inSentence = (item: string) => nameOf(item).toLowerCase().replace("kerala", "Kerala");

/** Names the dish people look for first. The menu itself starts with rice and roti. */
export function mealSummary(items: string[]): { dish: string; sides: string } {
  const ranked = items
    .filter((item) => !(item === "Kerala rice" && items.includes("Rice")))
    .sort((a, b) => rank(a) - rank(b));
  const [dish = "", ...others] = ranked;
  const staples = others.filter((item) => rank(item) === 4)
    .sort((a, b) => Number(/^(tea|coffee)$/i.test(b)) - Number(/^(tea|coffee)$/i.test(a)));
  const sides = [...others.filter((item) => rank(item) < 4).slice(0, 2), ...staples.slice(0, 2)].map(inSentence);
  const last = sides.pop();
  return { dish: nameOf(dish), sides: last ? `With ${sides.length ? `${sides.join(", ")} and ` : ""}${last}` : "" };
}
