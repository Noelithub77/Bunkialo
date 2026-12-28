import { INK, mix, noise, pop, type Point, type Scene } from "./pen";
import { arc, SKIN, studentHead } from "./student";
import { blob } from "./time";

const SPINES = ["#FF7A70", "#FFC562", "#7ADBC8", "#5FB0FF", "#A78BFA", "#F48FB1", "#9BE28A"];

/** The most bunked weekday, spent in a hammock by the sea. */
export function hammockScene(day: string): Scene {
  const rope = (share: number, swing: number): Point => (
    [41 + share * 218 + swing * Math.sin(share * Math.PI), 210 + 82 * Math.sin(share * Math.PI) ** 0.8]
  );
  const palm = (x: number, lean: number): Point[] => (
    Array.from({ length: 9 }, (_, index): Point => [x + lean * (index / 8) ** 2, 384 - index * 35])
  );
  return {
    tint: "#FF8A5C",
    dots: [...blob(150, 176, 44, "#FFD98A"), ...blob(150, 282, 60, INK.red)],
    draw: (pen, time) => {
      // The sun over the sea
      pen.glow(150, 178, 150, "#FF8A5C", 0.55);
      pen.circle(150, 178, 46, ["#FFE9A8", "#FF7A5C"]);
      pen.box(-40, 196, 380, 124, 0, ["#2A5C7A", "#123247"]);
      for (let index = 0; index < 9; index += 1) {
        const wide = 46 - index * 3.6 + Math.sin(time * 1.8 + index) * 6;
        pen.line([[150 - wide, 203 + index * 9], [150 + wide, 203 + index * 9]], 2.6, "#FFC58A", 0.75 - index * 0.07);
      }
      const shore = Array.from({ length: 39 }, (_, index): Point => [-40 + index * 10, 316 + 5 * Math.sin(index * 0.35 + time * 0.7)]);
      pen.line(shore, 4, "#D5F0F5", 0.6);
      pen.shape([...shore, [340, 440], [-40, 440]], ["#D9A066", "#000000"]);
      // The palms
      const breeze = Math.sin(time * 0.9) * 0.05;
      for (const [x, lean, side] of [[34, 10, 1], [266, -10, -1]] as const) {
        const trunk = palm(x, lean);
        pen.line(trunk, 13, "#7A5148");
        for (const [left, down] of trunk.slice(1, -1)) pen.line([[left - 5, down], [left + 5, down - 2]], 2, "#5A3A34");
        const [topX, topY] = trunk[8];
        for (const [index, angle] of [-2.75, -2.1, -1.45, -0.8, -0.2].entries()) {
          const turn = angle + breeze * (index + 1);
          const tip: Point = [topX + 62 * Math.cos(turn), topY + 44 * Math.sin(turn) + 26];
          const bend = (lift: number) => Array.from({ length: 9 }, (_, step): Point => {
            const share = step / 8;
            return [mix(topX, tip[0], share), mix(topY, tip[1], share) - Math.sin(share * Math.PI) * lift];
          });
          pen.shape([...bend(30), ...bend(15).reverse()], index % 2 ? "#3F9A78" : "#2F7A60");
        }
        pen.circle(topX + side * 5, topY + 7, 6, "#6B4030");
      }
      // The hammock
      const swing = Math.sin(time * 1.3) * 7;
      const cloth = Array.from({ length: 25 }, (_, index) => rope(0.14 + (index / 24) * 0.72, swing));
      pen.line([rope(0, swing), cloth[0]], 2.5, "#F5E6CF");
      pen.line([cloth[24], rope(1, swing)], 2.5, "#F5E6CF");
      const [headX, headY] = rope(0.27, swing);
      // Knees up, one foot over the edge
      pen.line([rope(0.5, swing), [178 + swing, 246], rope(0.8, swing)], 14, "#3E5C9A");
      pen.circle(rope(0.82, swing)[0], rope(0.82, swing)[1] - 6, 8, SKIN);
      pen.line([[headX + 14, headY - 4], rope(0.52, swing)], 27, "#9A86F0");
      studentHead(pen, headX - 1, headY - 17, 20, "cool", time, -0.22);
      const low = cloth.map(([x, y], index): Point => [x, y + 20 * Math.sin((index / 24) * Math.PI)]);
      pen.shape([...cloth, ...low.reverse()], ["#FF8F7F", "#C94A40"]);
      // The drink
      const glass: Point = [headX + 46, headY - 20 + Math.sin(time * 1.3) * 1.5];
      pen.line([[headX + 22, headY + 2], [glass[0], glass[1] + 14]], 8, SKIN);
      pen.line([[glass[0] + 2, glass[1] + 4], [glass[0] + 9, glass[1] - 19]], 2.5, "#FFFFFF");
      pen.shape([[glass[0] - 9, glass[1] - 9], [glass[0] + 9, glass[1] - 9], [glass[0] + 6, glass[1] + 14], [glass[0] - 6, glass[1] + 14]], ["#FFD98A", "#FF9A4B"]);
      // The calendar page stuck in the sand
      pen.box(113, 338, 74, 62, 9, ["#FFFFFF", "#E8DCCB"]);
      pen.box(113, 338, 74, 17, 8, INK.red);
      for (const x of [132, 168]) pen.box(x - 2, 332, 4, 12, 2, "#5A3A34");
      pen.text(day, 150, 387, { size: 27, ink: "#3A1A14", bold: true, align: "center" });
    },
  };
}

/** The longest day: walking home at night with a book for every class. */
export function booksScene(classes: number): Scene {
  const thick = Math.min(23, 168 / classes);
  const books = Array.from({ length: classes }, (_, index) => ({
    wide: 82 + noise(index + 4) * 24, shift: (noise(index + 20) - 0.5) * 14, color: SPINES[index % SPINES.length],
  }));
  const hold = 316;
  return {
    tint: "#4C6FFF",
    dots: books.flatMap(({ color }, index) => blob(178, hold - (index + 0.5) * thick, 26, color, 24)),
    draw: (pen, time) => {
      for (let index = 0; index < 40; index += 1) pen.circle(noise(index) * 340 - 20, noise(index + 50) * 250 - 10, 0.9, INK.bright, 0.14 + 0.3 * noise(index + 90));
      pen.glow(248, 48, 62, "#DDE6FF", 0.4);
      pen.circle(248, 48, 19, ["#FFFFFF", "#C9D5F5"]);
      // Lamps go by, so the walk reads as moving
      for (const lamp of [0, 1]) {
        const x = 340 - ((time * 26 + lamp * 210 + 120) % 420);
        pen.glow(x + 20, 176, 74, INK.amber, 0.38);
        pen.line([[x, 384], [x, 168], [x + 20, 168]], 5, "#2C3550");
        pen.box(x + 9, 167, 22, 8, 3, INK.amber);
      }
      pen.box(-40, 384, 380, 60, 0, ["#141B33", "#000000"]);
      const step = time * 5;
      const hop = Math.abs(Math.sin(step)) * 3;
      const legs = [0, Math.PI].map((phase) => ({ reach: Math.sin(step + phase) * 19, lift: Math.max(0, Math.cos(step + phase)) * 9 }));
      for (const [index, { reach, lift }] of legs.entries()) {
        const foot: Point = [92 + reach, 380 - lift];
        pen.line([[92, 328 - hop], [96 + reach * 0.6, 354 - lift * 0.7], foot], 14, index ? "#3E5C9A" : "#2B4272");
        pen.line([foot, [foot[0] + 9, foot[1]]], 10, "#E9E2F5");
      }
      pen.box(56, 262 - hop, 26, 56, 11, ["#F0A24B", "#B86A2A"]);
      pen.shape([...arc(94, 268 - hop, 22, Math.PI, Math.PI * 2, 12), ...arc(107, 330 - hop, 8, 0, Math.PI / 2, 5), ...arc(81, 330 - hop, 8, Math.PI / 2, Math.PI, 5)], ["#9A86F0", "#5B48B0"]);
      studentHead(pen, 97, 222 - hop, 27, "tired", time, -0.08);
      const drip = (time * 0.8) % 1;
      pen.circle(70 - drip * 5, 206 + drip * 26 - hop, 3.4, "#8FD0FF", 1 - drip);
      // The pile leans further the higher it goes
      const sway = Math.sin(step / 2) * 5;
      books.forEach(({ wide, shift, color }, index) => {
        const landed = pop(time, 0.1 + index * 0.13, 0.4);
        if (landed <= 0) return;
        const x = 178 + shift + sway * ((index + 1) / classes) ** 1.6 - wide / 2;
        const y = hold - (index + 1) * thick - hop - 40 * (1 - landed);
        pen.box(x, y, wide, thick - 2, 4, color);
        pen.box(x + wide - 9, y + 3, 9, thick - 8, 1, "#FFF6E3");
        pen.box(x + 10, y + 2, 4, thick - 6, 1, "#00000040");
      });
      pen.line([[100, 280 - hop], [118, 318 - hop], [192, 321 - hop]], 15, "#7F6BDD");
      pen.circle(197, 320 - hop, 9, SKIN);
    },
  };
}
