import type { Rewind } from "@/utils/rewind";
import { ghost } from "./ghost";
import { clamp, INK, mix, noise, pop, type Dot, type Point, type Scene } from "./pen";
import { arc, SKIN } from "./student";
import { blob } from "./time";

/** Every bunk the student could still have taken, kept in a jar. */
export function jarScene(spare: number): Scene {
  const shown = Math.min(spare, 48);
  const across = [12, 24].reduce((columns, limit) => columns + (shown > limit ? 1 : 0), 4);
  const step = 168 / across;
  const size = Math.min(34, step * 0.86);
  const ghosts = Array.from({ length: shown }, (_, index) => {
    const row = Math.floor(index / across);
    const inRow = Math.min(across, shown - row * across);
    return {
      x: 150 + ((index % across) - (inRow - 1) / 2) * step + (noise(index) - 0.5) * 6,
      y: 352 - row * Math.min(size + 9, 200 / Math.ceil(shown / across)) + (noise(index + 9) - 0.5) * 5,
    };
  });
  const jar: Point[] = [
    [96, 112], [204, 112], ...arc(222, 164, 32, -Math.PI / 2 + 0.3, 0, 8), ...arc(228, 364, 26, 0, Math.PI / 2, 8),
    ...arc(72, 364, 26, Math.PI / 2, Math.PI, 8), ...arc(78, 164, 32, Math.PI, Math.PI * 1.5 - 0.3, 8), [96, 112],
  ];
  return {
    tint: "#2BB6A0",
    dots: ghosts.flatMap(({ x, y }) => blob(x, y, size * 0.4, INK.teal, 8)),
    draw: (pen, time) => {
      pen.glow(150, 262, 190, "#2BB6A0", 0.35 + 0.06 * Math.sin(time * 1.5));
      pen.box(20, 390, 260, 12, 5, ["#7A5148", "#4A2F2A"]);
      pen.shape(jar, ["#D5F0E826", "#7ADBC83A"]);
      ghosts.forEach(({ x, y }, index) => {
        const landed = pop(time, index * 0.05, 0.5);
        if (landed <= 0) return;
        ghost(
          pen, x - size / 2 + Math.sin(time * 0.9 + index * 1.7) * 2.5, y - size / 2 - 150 * (1 - landed) + Math.sin(time * 1.4 + index) * 3,
          size, index % 3 ? INK.teal : "#B6F0E4", clamp(landed * 1.4), time + index,
        );
      });
      pen.line(jar, 3.5, "#D5F0E8", 0.65);
      pen.line([[62, 178], [62, 318]], 7, "#FFFFFF", 0.28);
      pen.line([[62, 334], [62, 344]], 7, "#FFFFFF", 0.28);
      pen.box(88, 98, 124, 18, 6, "#D5F0E8", 0.55);
      pen.box(97, 68, 106, 34, 9, ["#D9A066", "#9A6A3E"]);
      for (let index = 0; index < 7; index += 1) pen.circle(108 + index * 14, 80 + noise(index) * 13, 1.8, "#7A5030");
    },
  };
}

/** One chalk mark for every class with each lecturer, over the student's own front seat. */
export function tallyScene({ lecturers }: Rewind): Scene {
  const rows = lecturers.slice(0, 4);
  const tall = Math.min(55, 222 / rows.length);
  const wide = Math.min(30, 236 / Math.ceil(rows[0].classes / 5));
  const top = 147 - (rows.length * tall) / 2;
  const marks = rows.flatMap(({ classes }, row) => Array.from({ length: classes }, (_, index): { mark: [Point, Point]; row: number; crossing: boolean } => {
    const part = index % 5;
    const x = 34 + Math.floor(index / 5) * wide;
    const y = top + row * tall + 23;
    const gap = wide * 0.18;
    const shaky = (seed: number) => (noise(row * 500 + index * 3 + seed) - 0.5) * 1.6;
    // The fifth mark crosses the four before it.
    const crossing = part === 4;
    return {
      row, crossing,
      mark: crossing
        ? [[x - gap * 0.6, y + 17 + shaky(1)], [x + gap * 3.6, y + 4 + shaky(2)]]
        : [[x + part * gap + shaky(1), y + shaky(3)], [x + part * gap + shaky(2), y + 21]],
    };
  }));
  const along = ([[fromX, fromY], [toX, toY]]: [Point, Point], share: number): Point => [mix(fromX, toX, share), mix(fromY, toY, share)];
  return {
    tint: "#2BB6A0",
    dots: marks.flatMap(({ mark }) => [0.2, 0.8].map((share): Dot => [...along(mark, share), 2.6, "#E8F7F1"])),
    draw: (pen, time) => {
      pen.glow(150, 150, 190, "#2BB6A0", 0.3);
      pen.box(10, 22, 280, 250, 11, ["#8A5A46", "#5A3A34"]);
      pen.box(20, 32, 260, 230, 5, ["#23594D", "#123A32"]);
      rows.forEach(({ name }, row) => pen.text(name, 32, top + row * tall + 14, { size: 14, ink: row ? "#A9CFC4" : "#FFFFFF", bold: true }, 1, 236));
      marks.forEach(({ mark, row, crossing }, index) => {
        const drawn = clamp((time - index * (2.2 / marks.length)) / 0.12);
        if (drawn) pen.line([mark[0], along(mark, drawn)], 2.4, crossing ? INK.amber : "#E8F7F1", row ? 0.6 : 1);
      });
      pen.box(48, 266, 26, 6, 2, "#FFFFFF");
      pen.box(84, 266, 16, 6, 2, INK.amber);
      // The student from behind, waving
      const wave = 215 + Math.sin(time * 5) * 5;
      const bob = Math.sin(time * 2.4) * 1.5;
      pen.line([[188, 368], [212, 336], [wave - 1, 296]], 18, "#7F6BDD");
      pen.circle(wave, 284, 11, SKIN);
      for (const finger of [-0.5, 0, 0.5]) pen.line([[wave, 284], [wave + 17 * Math.sin(finger), 284 - 17 * Math.cos(finger)]], 5.5, SKIN);
      pen.box(139, 330, 22, 28, 4, "#D39A74");
      pen.shape([
        ...arc(132, 376, 32, Math.PI, Math.PI * 1.5, 8), ...arc(168, 376, 32, Math.PI * 1.5, Math.PI * 2, 8), [200, 412], [100, 412],
      ], ["#9A86F0", "#5B48B0"]);
      for (const side of [-1, 1]) pen.circle(150 + side * 29, 318 + bob, 6, SKIN);
      pen.circle(150, 312 + bob, 30, "#2B1D1A");
      pen.line(arc(150, 312 + bob, 21, Math.PI * 1.15, Math.PI * 1.5, 8), 3, "#4A332D");
      pen.box(70, 386, 160, 30, 8, ["#B07A5E", "#5A3A34"]);
    },
  };
}
