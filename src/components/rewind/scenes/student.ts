import { type Pen, type Point } from "./pen";

const TURN = Math.PI * 2;
export const SKIN = "#E8B08A";
const HAIR = "#2B1D1A";
const FACE = "#4A2A20";

export type Mood = "asleep" | "cool" | "tired";

/** Points along part of a circle. Angles are in radians, clockwise from the right. */
export const arc = (x: number, y: number, radius: number, from: number, to: number, count = 15): Point[] =>
  Array.from({ length: count }, (_, index) => {
    const angle = from + (index / (count - 1)) * (to - from);
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  });

/** The head of the student who appears on several pages. `lean` turns it, in radians. */
export function studentHead(pen: Pen, x: number, y: number, radius: number, mood: Mood, time: number, lean = 0) {
  const at = (across: number, down: number): Point => [
    x + (across * Math.cos(lean) - down * Math.sin(lean)) * radius,
    y + (across * Math.sin(lean) + down * Math.cos(lean)) * radius,
  ];
  const curve = (across: number, down: number, wide: number, bend: number) =>
    [0, 1, 2, 3, 4, 5, 6].map((step) => at(across - wide + (step / 3) * wide, down + Math.sin((step / 6) * Math.PI) * bend));
  pen.circle(x, y, radius, SKIN);
  pen.shape(arc(x, y - radius * 0.05, radius * 1.1, lean + Math.PI * 0.95, lean + TURN * 1.025 - Math.PI * 0.05), HAIR);
  if (mood === "asleep") {
    for (const side of [-0.28, 0.4]) pen.line(curve(side, 0.18, 0.21, 0.14), radius * 0.095, FACE);
    pen.circle(...at(0.12, 0.6), radius * (0.12 + 0.04 * Math.sin(time * 1.6)), "#9A4B3C");
    return;
  }
  if (mood === "cool") {
    pen.line([at(-0.95, 0.08), at(0.95, 0.08)], radius * 0.1, "#101014");
    for (const side of [-0.4, 0.4]) {
      pen.shape([at(side - 0.33, 0.04), at(side + 0.33, 0.04), at(side + 0.25, 0.36), at(side - 0.25, 0.36)], "#101014");
      pen.line([at(side - 0.16, 0.13), at(side - 0.05, 0.26)], radius * 0.06, "#7FB6FF");
    }
    pen.line(curve(0, 0.56, 0.26, 0.17), radius * 0.09, FACE);
    return;
  }
  const blink = time % 3.4 > 3.25;
  for (const side of [-0.36, 0.36]) {
    pen.line([at(side - 0.18, 0.12), at(side + 0.18, 0.12)], radius * 0.09, FACE);
    if (blink) pen.line([at(side - 0.14, 0.2), at(side + 0.14, 0.2)], radius * 0.09, FACE);
    else pen.circle(...at(side, 0.2), radius * 0.09, FACE);
  }
  pen.line(curve(0, 0.64, 0.18, -0.1), radius * 0.09, FACE);
}
