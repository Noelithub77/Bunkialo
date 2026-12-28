import { INK, type Pen, type Point } from "./pen";

const DOME = Array.from({ length: 13 }, (_, index): Point => {
  const angle = Math.PI + (index / 12) * Math.PI;
  return [0.5 + 0.42 * Math.cos(angle), 0.46 + 0.44 * Math.sin(angle)];
});

/** A little ghost, for a class the student was not in. */
export function ghost(pen: Pen, x: number, y: number, size: number, color: string, alpha: number, time: number) {
  const at = ([across, down]: Point): Point => [x + across * size, y + down * size];
  const hem = Array.from({ length: 19 }, (_, index): Point => (
    [0.92 - (index / 18) * 0.84, 1.02 + 0.075 * Math.cos((index / 18) * Math.PI * 6 + time * 3)]
  ));
  pen.shape([...DOME, ...hem].map(at), color, alpha);
  for (const side of [0.36, 0.64]) pen.circle(...at([side, 0.48]), size * 0.075, INK.black, alpha);
}
