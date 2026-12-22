import type { LivePicture } from "@/types";
import { circle } from "@/utils/campus-map/drawing";

type Shape = LivePicture["shapes"][number];

const fill = (color: string, ...paths: string[]): Shape => ({ d: paths.join(""), fill: color });
const line = (color: string, width: number, ...paths: string[]): Shape => ({ d: paths.join(""), stroke: color, width });
const oval = (x: number, y: number, rx: number, ry: number) =>
  `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;

const drumstick: Shape[] = [
  line("#F6EBD8", 5, "M29 29L36.5 36.5"),
  fill("#F6EBD8", circle(39, 35.5, 3.4), circle(35.5, 39, 3.4)),
  fill("#C8602A", "M8.5 18C8 10 15 5.5 23 7C32 8.7 37 16 35 24C33.5 30 28.5 33 23 31.7C15 30 9 25.5 8.5 18Z"),
  fill("#9C4018", "M10 23.5C15 28 25 29 34.7 25C33 30.5 28.2 32.9 23 31.7C16.7 30.3 12 27.5 10 23.5Z"),
  line("#F0A468", 2.6, "M14 16C15 12.7 18 11.2 21.5 11.5"),
];

const samosa: Shape[] = [
  fill("#E3A24B", "M21.3 9.5C22.5 7.5 25.5 7.5 26.7 9.5L42 34.5C43.7 37.5 42 41 38.5 41H9.5C6 41 4.3 37.5 6 34.5Z"),
  fill("#C27E2E", "M24 8L27 10L42 34.5C43.7 37.5 42 41 38.5 41H31C31 30 28.5 18 24 8Z"),
  line("#F7CE8B", 2.4, "M20 17L12.5 30"),
  line("#9A5E1E", 1.8, "M10 36.5l2.5 2.5M16 36.5l2.5 2.5M22 36.5l2.5 2.5M28 36.5l2.5 2.5M34 36.5l2.5 2.5"),
];

const idliAt = (x: number, y: number): Shape[] => [
  fill("#D8D1C0", `M${x - 10.5} ${y}v3.5a10.5 6 0 0 0 21 0v-3.5Z`),
  fill("#FBF8F0", oval(x, y, 10.5, 6)),
];
const idli: Shape[] = [
  fill("#3E9150", oval(24, 32, 22, 11)),
  line("#66B874", 1.4, "M4 32H44"),
  ...idliAt(14.5, 21), ...idliAt(33.5, 21), ...idliAt(24, 31),
  line("#E3DCCB", 1, "M13.5 31a10.5 6 0 0 1 21 0"),
];

const dosa = (skin: string, crust: string): Shape[] => [
  fill("#4A4C57", oval(24, 32, 22, 11)),
  fill("#6A6D7A", oval(24, 31, 19.5, 9)),
  line(skin, 13, "M11 28L37 15"),
  line(crust, 1.8, "M12 24.5L33 14M15 31.5L38.5 19.8"),
  fill(crust, oval(38, 14.6, 4.2, 6)),
  fill(skin, oval(38.3, 14.4, 2.2, 3.6)),
  fill("#F4F1E8", circle(33, 33, 5.4)), fill("#8FD06A", circle(32, 32, 1.1), circle(35, 34, 1.1)),
];

const puri: Shape[] = [
  fill("#C9832F", circle(31.5, 19, 12)), fill("#E9AE58", circle(30.8, 18, 10.8)),
  fill("#C9832F", circle(18, 29, 14)), fill("#EDB562", circle(17.2, 27.8, 12.6)),
  line("#FCE0AC", 2.6, "M9.5 25C10.5 20.5 13.5 18.5 17 18"),
  fill("#D2924A", circle(21, 31, 1.6), circle(15, 34, 1.3), circle(35, 15, 1.4)),
];

const naan: Shape[] = [
  fill("#C98F45", "M25 4C35 8 42 20 40.5 31C39 40.5 32 45 24 44.5C15 44 8 39.5 7.5 31C7 20 15 7 25 4Z"),
  fill("#F0CD93", "M24.5 6.5C33 10 39 20.5 37.8 30.5C36.7 38.5 31 42 24 41.8C16.5 41.5 10.7 38 10.2 30.5C9.7 21 16 9.5 24.5 6.5Z"),
  fill("#B8722E", oval(20, 20, 3, 2), oval(30, 24, 3.4, 2.2), oval(17.5, 31, 2.8, 2), oval(28, 35, 3, 2), oval(25.5, 13, 1.8, 1.4)),
];

const corn: Shape[] = [
  line("#F5C93B", 15, "M20 28L32 14"),
  line("#D99C1E", 1.5, "M16.5 20.5L27.5 32M20.5 15.8L32 27.5M25 11L36.5 22.5M29 8.5L38.5 18"),
  line("#FBE28A", 1.6, "M17 25L30.5 9.3M25.5 32.5L38 18"),
  fill("#5DAA4F", "M5 43C5 32 10 24 18 20.5C16 29 18 34 26 38C19 43.5 12 44.5 5 43Z"),
  fill("#3F8A3C", "M5 43C14 41 24 38.5 31 28.5C33 37.5 21 47 5 43Z"),
];

const fritter: Shape[] = [
  fill("#C67F2A", "M5 24C12 32.5 29 31 38 14.5C40.5 10 45 13 43 18C35 37 14 41 4 30.5C1 27 2.5 21.5 5 24Z"),
  fill("#EFB252", "M6 25.5C14 32.5 30 30 39 15.5C40.5 13.5 42.5 15 41.5 17.5C34 33.5 15 37.5 6 29.5C4 27.5 4.5 24.5 6 25.5Z"),
  line("#FBD995", 2, "M13 30C21 31 29 27.5 34 21.5"),
  fill("#B8722A", circle(11, 31.5, 1.2), circle(22, 33, 1.3), circle(32, 27, 1.2), circle(38, 20.5, 1.1)),
];

const bun = (filling: Shape[]): Shape[] => [
  fill("#B8692C", "M7 34H41V36C41 39.5 38.5 41 35.5 41H12.5C9.5 41 7 39.5 7 36Z"),
  ...filling,
  fill("#DE9549", "M7 24C7 14 14.5 8 24 8S41 14 41 24Z"),
  line("#F5C78C", 2.6, "M13.5 17.5C15.5 14 18.5 12.7 22 12.3"),
];
const creamBun = bun([
  fill("#FFF7E8", "M6 24H42V29C42 32 39.5 32 38.5 30.5C37 33.5 33.5 33.5 32 30.5C30.5 33.5 27 33.5 25.5 30.5C24 33.5 20.5 33.5 19 30.5C17.5 33.5 14 33.5 12.5 30.5C11 33 6 33 6 29Z", "M8 29H40V34H8Z"),
]);
const vadaPav = bun([
  fill("#D9A03A", "M9 27C9 24 13 23 24 23S39 24 39 27V31C39 34 35 35 24 35S9 34 9 31Z"),
  line("#7DBB55", 3, "M8 25C12 28 15 24 19 26.5C23 29 26 24 30 26.5C34 28.5 37 25 40 25.5"),
]);

const BOWL = "#7187A6";
const BOWL_SHADE = "#566A87";

/** Rice piled above the rim. */
const riceBowl = (rice: string, grain: string, ...toppings: Shape[]): Shape[] => [
  fill(rice, "M7 27C7 23 10 21 12 19.5C13.5 14 19 11 24.5 11.5C30.5 11 35 14.5 36.5 19C39.5 21 41 24 41 27Z"),
  line(grain, 1.5, "M14 22l2-1M20 16l2 .8M27 15.5l1.8-1M32 20l2 .8M18 25l2-.8M25 21l2 .8M36 24.5l1.5-.8M12 25.5l1 .3"),
  ...toppings,
  fill(BOWL, "M4.5 26H43.5C43.5 36 36 43 24 43S4.5 36 4.5 26Z"),
  fill(BOWL_SHADE, "M7.5 33.5C14 38 34 38 40.5 33.5C37.5 39.5 31.8 43 24 43S10.5 39.5 7.5 33.5Z"),
];
const biryani = riceBowl(
  "#F0B84C", "#C97B22",
  line("#F6EBD8", 3, "M31.5 12L35 7.5"), fill("#F6EBD8", circle(36.5, 7.8, 1.9), circle(34.3, 6, 1.9)),
  fill("#B4531F", "M19 22C18 16 23 12 28.5 12.5C33 13 34 18 31 21.5C28 25 20 26 19 22Z"),
  line("#E08A50", 1.8, "M22.5 18.5C23.5 16.5 25 15.7 27 15.5"),
  fill("#6FB04E", oval(14, 21, 2.2, 1.2), oval(37, 23, 2, 1.1)),
);
const eggRice = riceBowl(
  "#F2D69A", "#C79A4C",
  fill("#FFFDF6", "M13 19C12 14 18 13.5 20 11.5C24 8 29 10 31 13C35.5 14 36 20 31.5 21.5C28 24 24 22 21 23C17 24 13.5 23 13 19Z"),
  fill("#F7A823", circle(24.5, 16.5, 4.2)), fill("#FFD27A", circle(23.2, 15.2, 1.2)),
);
const jeeraRice = riceBowl("#F5EFDD", "#8A5A2B", fill("#6FB04E", oval(24, 15, 2.2, 1.2), oval(16, 22, 1.8, 1)));

/** A dish served in its gravy, with the pieces showing. */
const curryBowl = (gravy: string, ...pieces: Shape[]): Shape[] => [
  fill(BOWL, "M4 20C4 35 12 42.5 24 42.5S44 35 44 20Z"),
  fill(BOWL_SHADE, "M8 32C15 37 33 37 40 32C36.5 39.3 31 42.5 24 42.5S11.5 39.3 8 32Z"),
  fill("#93A7C4", oval(24, 20, 20, 9)), fill(gravy, oval(24, 20.4, 17.4, 7)),
  ...pieces,
];
const beans = (color: string, shine: string): Shape[] => [
  line(color, 5, "M13 20c1.5-2 4-2 5.5-.5M22.5 17c2-1.5 4.5-1 5.5 .8M31 21c1.5-2 4-2 5 0M21 23.8c2-1.3 4.5-1 5.5 .5"),
  line(shine, 1.2, "M13.5 18.8c1.2-1 2.5-1.2 3.6-.8M23 15.8c1.2-.7 2.5-.7 3.5 0M31.5 19.7c1-1 2.3-1.2 3.3-.6"),
];
const cubes = (top: string, side: string): Shape[] => [
  fill(side, "M11 17.5h8v6h-8ZM21.5 19.5h8v6h-8ZM30 14.5h7.5v6H30ZM20.5 12h7v5h-7Z"),
  fill(top, "M11 17.5l2-2.5h8l-2 2.5ZM21.5 19.5l2-2.5h8l-2 2.5ZM30 14.5l2-2.5h7.5l-2 2.5ZM20.5 12l2-2.5h7l-2 2.5Z"),
];
const leaves = fill("#8FD06A", oval(17, 16.5, 1.8, 1), oval(33, 23.5, 1.8, 1));

const steam = line("#C9D3E2", 2, "M18 9q-2-2.5 0-5M25 8q-2-2.5 0-5M32 9q-2-2.5 0-5");

const greens = curryBowl("#5E9E45",
  fill("#A9D977", "M11 19l5-3 1.5 2-5 3ZM22 16l5-2 1 2.2-5 2ZM30 21l5-3 1.5 2-5 3ZM19 23l5.5-1.5 .7 2.2-5.5 1.5Z"),
  fill("#F0894A", "M18 18.5l3-1.5 1 1.8-3 1.5ZM28 17.5l3 1-.7 2-3-1ZM14 22l3 .8-.6 1.9-3-.8Z"),
  fill("#FFF6E0", circle(26, 20.5, 0.9), circle(33, 16.5, 0.9), circle(12.5, 18, 0.9), circle(23, 25.3, 0.8)));

const chaat = curryBowl("#8A4B24",
  fill("#E8B260", circle(15, 17, 5), circle(25, 14.5, 5.4), circle(34, 17.5, 4.8), circle(21, 21.5, 4.4)),
  fill("#FBE0AE", circle(13.7, 15.5, 1.3), circle(23.5, 12.7, 1.4), circle(32.7, 16, 1.2)),
  fill("#C93F5C", oval(29, 21.5, 2.2, 1.1), oval(18.5, 13, 2, 1)),
  fill("#8FD06A", oval(30, 12.5, 1.9, 1), oval(12.5, 21.8, 1.8, 1), oval(25.5, 22.8, 1.8, 1)));

const bhaji: Shape[] = [
  ...curryBowl("#D2481F", fill("#FBE58E", "M20.5 16.5l6-1.5 2 4-6 1.7Z"), leaves),
];

// The first match wins, so a mixed name such as "Paneer Biryani" is drawn as what it mostly is.
const DISHES: [RegExp, Shape[]][] = [
  [/egg.*rice/i, eggRice],
  [/biryani/i, biryani],
  [/rice/i, jeeraRice],
  [/samosa/i, samosa],
  [/pazhampuri/i, fritter],
  [/idl[iy]/i, idli],
  [/pesarattu/i, dosa("#B5BE5A", "#7F8A33")],
  [/dosa/i, dosa("#EBB45F", "#B87A2C")],
  [/chaat|bhel/i, chaat],
  [/puri\b/i, puri],
  [/naan|roti|paratha/i, naan],
  [/vada pav/i, vadaPav],
  [/pav bhaji/i, bhaji],
  [/bun/i, creamBun],
  [/corn/i, corn],
  [/thoran|poriyal|stir fry|gourd|cabbage|beans/i, greens],
  [/chicken|mutton/i, drumstick],
  [/paneer/i, curryBowl("#E07B2C", ...cubes("#FFFBF0", "#E8DCC0"), leaves)],
  [/rajma|chan+a/i, curryBowl("#A83E1E", ...beans("#6E1F16", "#C9695A"), leaves)],
  [/soya/i, curryBowl("#8C4A20", ...cubes("#D9A066", "#AF7539"), leaves)],
  [/matar|peas/i, curryBowl("#C9772A", ...cubes("#FBDD83", "#E2B44A"),
    fill("#6DB24F", circle(13, 21.5, 2.2), circle(20.5, 18, 2.2), circle(30.8, 22.3, 2.2), circle(26, 24.8, 2.1), circle(37, 19, 2.1)),
    fill("#B5E08C", circle(12.4, 20.8, 0.7), circle(19.9, 17.3, 0.7), circle(30.2, 21.6, 0.7), circle(36.4, 18.3, 0.7)))],
  [/potato|aloo/i, curryBowl("#D8902A", ...cubes("#FBDD83", "#E2B44A"), leaves)],
  [/dal|pappu|sambar|puliss?ery/i, curryBowl("#F0B93A", line("#C2321F", 2, "M20 20c3-2 6-1.5 8 .5"), leaves)],
];
const ANY_DISH = curryBowl("#CF5B27", leaves, steam);

/** A drawing of the dish on a dark tile, so it reads on light and dark notifications. */
export function dishIcon(dish: string): LivePicture {
  const shapes = DISHES.find(([name]) => name.test(dish))?.[1] ?? ANY_DISH;
  return { width: 48, height: 48, labels: [], shapes: [{ d: "M0 0H48V48H0Z", fill: "#17171B" }, ...shapes] };
}
