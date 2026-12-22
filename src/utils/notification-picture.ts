import type { NotificationGlyph, NotificationPicture } from "@/types";
import { encodeRgbPng, parseHex } from "@/widgets/gradient-png";

type Line = [x: number, y: number][];

// Drawn on a 24 by 24 grid with round 2 unit strokes, like the app's outline icons.
const SIZE = 96;
const UNIT = SIZE / 24;
const BASE = 18;

const arc = (cx: number, cy: number, radius: number, share = 1): Line => {
  const steps = Math.max(2, Math.ceil(48 * share));
  return Array.from({ length: steps + 1 }, (_, index) => {
    const angle = (index / steps) * share * 2 * Math.PI - Math.PI / 2;
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
  });
};

const GLYPHS: Record<NotificationGlyph, Line[]> = {
  absent: [[[7.5, 7.5], [16.5, 16.5]], [[16.5, 7.5], [7.5, 16.5]]],
  present: [[[6.5, 12.5], [10.5, 16.5], [17.5, 8.5]]],
  deadline: [arc(12, 12, 7), [[12, 8], [12, 12], [14.8, 13.6]]],
  task: [[[7, 5], [17, 5], [17, 19], [7, 19], [7, 5]], [[10, 10], [14, 10]], [[10, 14], [14, 14]]],
  rewind: [[[11.5, 7], [6.5, 12], [11.5, 17]], [[18, 7], [13, 12], [18, 17]]],
  event: [[[5.5, 7], [18.5, 7], [18.5, 18.5], [5.5, 18.5], [5.5, 7]], [[5.5, 11], [18.5, 11]], [[9, 5], [9, 8]], [[15, 5], [15, 8]]],
};

function distance(x: number, y: number, line: Line) {
  let nearest = Infinity;
  for (let index = 1; index < line.length; index += 1) {
    const [ax, ay] = line[index - 1];
    const [bx, by] = line[index];
    const dx = bx - ax;
    const dy = by - ay;
    const along = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    nearest = Math.min(nearest, Math.hypot(x - ax - dx * along, y - ay - dy * along));
  }
  return nearest;
}

/** Draws the square picture beside a notification: an icon, or a ring filled to a percentage. */
export function drawNotificationPicture({ color, ...picture }: NotificationPicture): Uint8Array {
  const accent = parseHex(color);
  const ring = "percent" in picture;
  const layers = ring
    ? [
        { lines: [arc(12, 12, 7.5)], width: 3, strength: 0.28 },
        { lines: [arc(12, 12, 7.5, Math.min(1, Math.max(0.01, picture.percent / 100)))], width: 3, strength: 1 },
      ]
    : [{ lines: GLYPHS[picture.glyph], width: 2, strength: 1 }];
  const raw = new Uint8Array(SIZE * (SIZE * 3 + 1));
  for (let py = 0; py < SIZE; py += 1) {
    for (let px = 0; px < SIZE; px += 1) {
      const x = (px + 0.5) / UNIT;
      const y = (py + 0.5) / UNIT;
      let amount = 0.13;
      for (const { lines, width, strength } of layers) {
        const edge = (width / 2 - Math.min(...lines.map((line) => distance(x, y, line)))) * UNIT + 0.5;
        amount += (strength - amount) * Math.min(1, Math.max(0, edge));
      }
      const pixel = py * (SIZE * 3 + 1) + 1 + px * 3;
      for (let index = 0; index < 3; index += 1) raw[pixel + index] = Math.round(BASE + (accent[index] - BASE) * amount);
    }
  }
  return encodeRgbPng(raw, SIZE);
}
