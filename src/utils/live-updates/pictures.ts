import type { LivePicture } from "@/types";

const WIDTH = 360;
const ROW = 34;
const NAME_LIMIT = 24;

const pill = (x: number, y: number, width: number, height: number) =>
  `M${x + width / 2} ${y}a${width / 2} ${width / 2} 0 0 1 ${width / 2} ${width / 2}v${height - width}a${width / 2} ${width / 2} 0 0 1 ${-width} 0v${width - height}a${width / 2} ${width / 2} 0 0 1 ${width / 2} ${-width / 2}Z`;

const MENU_LINE = 13;

/** Breaks a dish name into short lines beside the photo. */
function wrap(name: string): string[] {
  const lines: string[] = [];
  for (const word of name.split(" ")) {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + word.length < MENU_LINE) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.slice(0, 3);
}

/** The best dish of a meal in large type over its photo, with what comes beside it. */
export function menuPicture(dish: string, sides: string[], photo: string): LivePicture {
  const lines = wrap(dish);
  const top = (160 - lines.length * 25 - sides.length * 19) / 2 + 20;
  return {
    width: WIDTH, height: 160, photo, shapes: [],
    labels: [
      ...lines.map((text, index) => ({ x: 18, y: top + index * 25, text, size: 21, color: "#FFFFFF" })),
      ...sides.map((text, index) => ({
        x: 18, y: top + lines.length * 25 + index * 19, text, size: 12.5, color: "#CFCED6",
      })),
    ],
  };
}

/** The day's classes as short rows: time, a bar in the course's colour, name and room. */
export function dayPicture(rows: { time: string; name: string; room: string; color: string }[]): LivePicture {
  // Android crops tall pictures, so a very full day keeps its first classes.
  const shown = rows.slice(0, 6);
  return {
    width: WIDTH,
    height: Math.max(120, shown.length * ROW + 20),
    shapes: shown.map(({ color }, index) => ({ d: pill(84, 16 + index * ROW, 4, 22), fill: color })),
    labels: shown.flatMap(({ time, name, room }, index) => {
      const y = 32 + index * ROW;
      return [
        { x: 74, y, text: time, size: 12.5, color: "#A5A4AB", align: "right" as const },
        { x: 98, y, text: name.length > NAME_LIMIT ? `${name.slice(0, NAME_LIMIT - 1).trimEnd()}…` : name, size: 14.5, color: "#FFFFFF" },
        { x: WIDTH - 14, y, text: room, size: 12.5, color: "#C5C4CB", align: "right" as const },
      ];
    }),
  };
}
