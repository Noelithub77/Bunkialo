import type { LivePicture } from "@/types";

const WIDTH = 360;
const ROW = 34;
const NAME_LIMIT = 24;

const pill = (x: number, y: number, width: number, height: number) =>
  `M${x + width / 2} ${y}a${width / 2} ${width / 2} 0 0 1 ${width / 2} ${width / 2}v${height - width}a${width / 2} ${width / 2} 0 0 1 ${-width} 0v${width - height}a${width / 2} ${width / 2} 0 0 1 ${width / 2} ${-width / 2}Z`;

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

/** A steaming bowl in the meal's colour. */
export const mealIcon = (color: string): LivePicture => ({
  width: 24,
  height: 24,
  labels: [],
  shapes: [
    { d: "M0 0H24V24H0Z", fill: "#17171B" },
    { d: "M5 12H19A7 7 0 0 1 5 12Z", stroke: color, width: 1.6 },
    { d: "M9.500 9q-1-1.500 0-3M14.500 9q-1-1.500 0-3", stroke: color, width: 1.4 },
  ],
})
