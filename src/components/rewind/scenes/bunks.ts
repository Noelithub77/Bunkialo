import type { Rewind } from "@/utils/rewind";
import { clamp, INK, noise, pop, rise, type Dot, type Point, type Scene } from "./pen";
import { ghost } from "./ghost";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** The most bunked courses. Every ghost is a class the student was not in. */
export function ghostsScene({ courses }: Rewind): Scene {
  // On a tie, the course with fewer classes was bunked harder.
  const rows = courses.filter(({ bunks }) => bunks).sort((a, b) => b.bunks - a.bunks || a.held - b.held).slice(0, 5);
  const step = Math.min(31, 252 / rows[0].bunks);
  const gap = Math.min(74, 370 / rows.length);
  const top = 212 - (rows.length * gap) / 2;
  const ghosts = rows.flatMap(({ bunks }, row) => Array.from({ length: bunks }, (_, index) => ({ row, x: 24 + index * step, y: top + row * gap + 35 })));
  const size = Math.min(23, step * 0.78);
  return {
    tint: "#F2645A",
    dots: ghosts.flatMap(({ row, x, y }) => [0, 1, 2, 3, 4, 5, 6].map((part): Dot => (
      [x + size * (0.3 + (part % 3) * 0.2), y + size * (0.25 + Math.floor(part / 3) * 0.3), 3.4, row ? "#8A4A45" : INK.red]
    ))),
    draw: (pen, time) => {
      rows.forEach(({ name, lecturer }, row) => {
        const y = top + row * gap;
        pen.text(lecturer ?? name, 24, y + 12, { size: 15.5, ink: row ? "#C4C4C4" : INK.bright, bold: true }, 1, 252);
        if (lecturer) pen.text(name, 24, y + 28, { size: 12.5, ink: row ? "#8A8A8A" : INK.soft }, 1, 252);
      });
      ghosts.forEach(({ row, x, y }, index) => {
        const landed = pop(time, index * 0.035, 0.5);
        if (!row) pen.glow(x + size / 2, y + size / 2, size, INK.red, 0.22 + 0.08 * Math.sin(time * 2 + index));
        ghost(pen, x, y - 16 * (1 - landed), size, row ? "#8A4A45" : INK.red, clamp(landed), time + index);
      });
    },
  };
}

/** The longest run without a bunk as the old phone game. The apple is the bunk that ended it. */
export function snakeScene({ streak }: Rewind): Scene {
  let columns = 7;
  const rowsFor = (wide: number) => Math.ceil(streak.count / (wide + 1)) * 2 + 1;
  while (rowsFor(columns) > columns * 1.15) columns += 1;
  const cell = Math.min(27, 250 / columns);
  const rows = rowsFor(columns);
  const left = 150 - ((columns - 1) * cell) / 2;
  const top = 212 - ((rows - 1) * cell) / 2;
  const pathAt = (index: number): Point => {
    const pass = Math.floor(index / (columns + 1));
    const along = index % (columns + 1);
    const column = Math.min(along, columns - 1);
    return [left + (pass % 2 ? columns - 1 - column : column) * cell, top + (pass * 2 + (along === columns ? 1 : 0)) * cell];
  };
  const path = Array.from({ length: streak.count }, (_, index) => pathAt(index));
  const apple = pathAt(streak.count);
  return {
    tint: "#2BB6A0",
    dots: path.flatMap(([x, y]) => [-0.2, 0.2].map((shift): Dot => [x + shift * cell, y, cell * 0.3, INK.teal])),
    draw: (pen, time) => {
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) pen.circle(left + column * cell, top + row * cell, 1.2, "#4A4A4A");
      }
      const length = Math.max(1, Math.round(path.length * clamp(time / 1.6)));
      const body = path.slice(0, length);
      const [headX, headY] = body[length - 1];
      const [neckX, neckY] = body[length - 2] ?? [headX - cell, headY];
      if (body.length > 1) pen.line(body, cell * 0.74, "#2F8F80");
      for (const [x, y] of body) pen.circle(x, y, cell * 0.17, "#9BEBDC", 0.8);
      const [aheadX, aheadY] = [(headX - neckX) / cell, (headY - neckY) / cell];
      pen.glow(headX, headY, cell * 1.6, INK.teal, 0.5);
      pen.circle(headX, headY, cell * 0.52, INK.teal);
      for (const side of [-1, 1]) {
        const [x, y] = [headX + (aheadX * 0.16 - aheadY * side * 0.22) * cell, headY + (aheadY * 0.16 + aheadX * side * 0.22) * cell];
        pen.circle(x, y, cell * 0.12, "#062B25", time % 3.4 > 3.25 ? 0.25 : 1);
      }
      if (streak.ended) {
        const [x, y] = [apple[0], apple[1] + Math.sin(time * 2.6) * 1.5];
        pen.glow(x, y, cell * 1.5, INK.red, 0.55);
        pen.circle(x, y, cell * 0.38, ["#FF9A8F", "#E0483C"]);
        pen.line([[x, y - cell * 0.34], [x + cell * 0.12, y - cell * 0.58]], cell * 0.1, INK.teal);
      }
    },
  };
}

/** Every bunk set free as a sky lantern. */
export function lanternsScene({ bunks }: Rewind): Scene {
  const count = Math.min(bunks, 60);
  const across = count > 30 ? 7 : count > 12 ? 5 : 3;
  const down = Math.ceil(count / across);
  const lanterns = Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / across);
    const size = (count > 30 ? 11 : 15) * (0.75 + noise(index + 3) * 0.7);
    return {
      x: 150 + ((index % across) + 0.5 + (row % 2 ? 0.22 : -0.22) + (noise(index) - 0.5) * 0.4 - across / 2) * (262 / across),
      y: 26 + (row + 0.5 + (noise(index + 60) - 0.5) * 0.5) * (330 / down), size, phase: noise(index + 200) * 6,
    };
  }).sort((a, b) => a.size - b.size);
  return {
    tint: "#8B5CF6",
    dots: lanterns.flatMap(({ x, y, size }) => Array.from({ length: 8 }, (_, part): Dot => (
      [x + ((part % 2) - 0.5) * size * 0.7, y + (Math.floor(part / 2) - 1.5) * size * 0.32, size * 0.2, INK.amber]
    ))),
    draw: (pen, time) => {
      for (let index = 0; index < 50; index += 1) pen.circle(noise(index + 7) * 340 - 20, noise(index + 70) * 380 - 20, 0.8, INK.bright, 0.1 + 0.25 * noise(index + 140));
      for (const { x: home, y: height, size, phase } of lanterns) {
        const x = home + Math.sin(time * 0.6 + phase) * 4;
        const y = height + 34 * (1 - rise(time, 0, 2.2)) + Math.sin(time * 0.8 + phase * 2) * 5;
        const [wide, tall] = [size * 0.52, size * 0.66];
        pen.glow(x, y + size * 0.15, size * 2.1, "#FF9F45", 0.42 + 0.08 * Math.sin(time * 5 + phase * 9));
        pen.shape([
          [x - wide * 0.72, y - tall], [x + wide * 0.72, y - tall], [x + wide, y - tall * 0.45],
          [x + wide * 0.72, y + tall], [x - wide * 0.72, y + tall], [x - wide, y - tall * 0.45],
        ], ["#E8743B", "#FFE3A3"]);
        pen.box(x - wide * 0.5, y + tall - 1, wide, 2.2, 1, "#FFF6DC");
      }
      const hills = Array.from({ length: 35 }, (_, index): Point => [-20 + index * 10, 398 - 12 * Math.sin(index * 0.33) - 7 * Math.sin(index * 0.8 + 2)]);
      pen.shape([...hills, [320, 440], [-20, 440]], ["#1E1636", "#000000"]);
    },
  };
}

/** A crescent: the outside of one circle, then back along a flatter one. */
const MOON = Array.from({ length: 40 }, (_, index): Point => {
  const angle = -2.2 + (index < 20 ? index : 39 - index) * (Math.PI / 19);
  const across = Math.cos(angle + 0.63) * (index < 20 ? 1 : 0.35);
  const along = Math.sin(angle + 0.63);
  return [258 + 13 * (across * Math.cos(0.63) + along * Math.sin(0.63)), 28 + 13 * (along * Math.cos(0.63) - across * Math.sin(0.63))];
});

/** The hostel at night: a floor for each week and a lit window for each day without a bunk. */
export function hostelScene({ days }: Rewind): Scene {
  const columns = Math.max(5, ...days.map(({ weekday }) => weekday + 1));
  const floors = Math.max(...days.map(({ week }) => week)) + 1;
  const floor = Math.min(22, 312 / floors);
  const [wide, left] = [204 / columns, 48];
  const roof = 392 - floors * floor - 12;
  const windows = days.map(({ week, weekday, perfect }, index) => ({
    x: left + weekday * wide + wide * 0.16, y: roof + 8 + week * floor, perfect, on: 0.1 + noise(index) * 1.5, warm: noise(index + 30),
  }));
  const [width, height] = [wide * 0.68, floor * 0.6];
  return {
    tint: "#3B5BDB",
    dots: windows.flatMap(({ x, y, perfect }) => [0.12, 0.37, 0.63, 0.88].map((share): Dot => (
      [x + width * share, y + height / 2, 3, perfect ? INK.amber : "#27304A"]
    ))),
    draw: (pen, time) => {
      for (let index = 0; index < 34; index += 1) pen.circle(noise(index) * 340 - 20, noise(index + 50) * 200 - 10, 0.9, INK.bright, 0.14 + 0.3 * noise(index + 90));
      pen.glow(262, 26, 44, "#DDE6FF", 0.35);
      pen.shape(MOON, ["#FFFFFF", "#C9D5F5"]);
      pen.box(left - 8, roof, 220, 392 - roof, 7, ["#18203A", "#0A0D18"]);
      pen.box(left + 20, roof - 12, 34, 13, 3, "#18203A");
      DAYS.slice(0, columns).forEach((day, index) => (
        pen.text(day, left + (index + 0.5) * wide, 410, { size: 12, ink: INK.soft, bold: true, align: "center" })
      ));
      for (const { x, y, perfect, on, warm } of windows) {
        const light = perfect ? rise(time, on, 0.25) : 0;
        pen.box(x, y, width, height, 2, "#27304A");
        if (!light) continue;
        pen.glow(x + width / 2, y + height / 2, width * 0.9, INK.amber, 0.2 * light);
        pen.box(x, y, width, height, 2, warm > 0.5 ? ["#FFE7B3", INK.amber] : ["#FFD98F", "#F2AE48"], light);
        pen.box(x + width / 2 - 0.7, y, 1.4, height, 0, "#6B4A18", light);
      }
      pen.line([[-20, 392], [320, 392]], 1.5, "#27304A");
    },
  };
}
