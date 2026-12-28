import type { Rewind } from "@/utils/rewind";
import { clamp, INK, noise, pop, rise, type Dot, type Point, type Scene } from "./pen";

/** Duty leave as a pile of passes for each month. */
export function passesScene({ dutyMonths }: Rewind): Scene {
  const most = Math.max(...dutyMonths.map(({ count }) => count));
  const column = Math.min(72, 268 / dutyMonths.length);
  const [wide, step] = [column * 0.74, Math.min(23, 270 / most)];
  const left = 150 - (dutyMonths.length * column) / 2;
  const passes = dutyMonths.flatMap(({ count }, month) => Array.from({ length: count }, (_, index) => ({
    month, index, x: left + (month + 0.5) * column + (noise(month * 40 + index) - 0.5) * 5, y: 364 - (index + 1) * step, best: count === most,
  })));
  const tall = step * 0.84;
  return {
    tint: "#2E8BE6",
    dots: passes.flatMap(({ x, y, best }) => [-0.4, -0.2, 0, 0.2, 0.4].map((share): Dot => (
      [x + wide * share, y + tall / 2, 4, best ? INK.blue : "#35608D"]
    ))),
    draw: (pen, time) => {
      for (const { x, y, best, month, index } of passes) {
        const landed = pop(time, month * 0.12 + index * 0.05, 0.45);
        const top = y - 60 * (1 - landed);
        const alpha = clamp(landed * 1.5);
        pen.box(x - wide / 2, top, wide, tall, 3, best ? ["#9BD0FF", "#4C9DF0"] : ["#4677A8", "#2C5179"], alpha);
        // The punched edge and tear line that make it a pass.
        for (const side of [-1, 1]) pen.circle(x + (side * wide) / 2, top + tall / 2, tall * 0.17, INK.black, alpha);
        for (let hole = 1; hole < 4; hole += 1) pen.circle(x + wide * 0.22, top + (tall * hole) / 4, 1, "#0B2036", alpha);
        pen.line([[x - wide * 0.32, top + tall / 2], [x + wide * 0.06, top + tall / 2]], 2, "#0B2036", alpha * 0.45);
      }
      dutyMonths.forEach(({ name, count }, month) => {
        const x = left + (month + 0.5) * column;
        const ink = count === most ? INK.bright : INK.soft;
        pen.text(`${count}`, x, 364 - count * step - 12, { size: 21, ink, bold: true, align: "center" }, rise(time, 0.6, 0.4));
        pen.text(column < 70 || name.length > 7 ? name.slice(0, 3) : name, x, 388, { size: 13, ink, bold: true, align: "center" });
      });
    },
  };
}

/** Splits a reason into two short lines at a space. */
function twoLines(text: string): string[] {
  const words = text.replace(/\s+/g, " ").split(" ");
  let first = words.shift() ?? "";
  while (words.length && first.length + words[0].length < 23) first += ` ${words.shift()}`;
  return [first, words.join(" ")].filter(Boolean);
}

const MOST_STOPS = 15;

/** Approved leaves as stops on the road home. A busy semester gets a thinner road and shorter lines. */
export function roadScene({ trips }: Rewind): Scene {
  const stops = trips.slice(-MOST_STOPS);
  const few = stops.length <= 4;
  const lined = stops.length > 7;
  const bends = Math.min(stops.length, 5) + 0.5;
  const sway = (share: number) => Math.sin(share * Math.PI * bends + 0.25);
  const at = (share: number): Point => [lined ? 44 + sway(share) * 15 : 70 + sway(share) * (few ? 30 : 26), 392 - share * 330];
  const road = Array.from({ length: 121 }, (_, index) => at(index / 120));
  const wide = few ? 26 : lined ? 17 : 21;
  const places = stops.map(({ label, reason }, index) => {
    // A few stops sit in the bends. More than that are spread evenly below the house.
    const [x, y] = at(few ? (index + 0.42) / bends : 0.03 + (index + 0.5) * (0.83 / stops.length));
    return { label, reason, x, y };
  });
  const pin = few ? 9 : lined ? 5 : 7;
  const letters = lined ? Math.min(14, 272 / stops.length * 0.72) : 0;
  // The words start right after the road, and the reasons line up after the longest date.
  const left = lined ? 82 : 130;
  const second = left + Math.max(...stops.map(({ label }) => label.length)) * letters * 0.53 + 9;
  const [homeX, homeY] = at(1);
  return {
    tint: INK.amber,
    dots: road.flatMap(([x, y]) => [-0.27, 0.27].map((shift): Dot => [x + shift * wide, y, wide * 0.13, shift > 0 ? "#6B5427" : "#4A4A4A"])),
    draw: (pen, time) => {
      for (let index = 0; index < 30; index += 1) pen.circle(noise(index + 11) * 340 - 20, noise(index + 31) * 160 - 10, 0.9, INK.bright, 0.12 + 0.25 * noise(index + 51));
      pen.line(road, wide + 4, "#2B2B2B");
      pen.line(road, wide, "#151515");
      for (let index = 2; index < 118; index += 6) pen.line(road.slice(index, index + 3), few ? 2 : 1.5, INK.amber, 0.75);

      pen.glow(homeX, homeY - 18, 62, INK.amber, 0.5);
      pen.box(homeX - 21, homeY - 26, 42, 32, 3, ["#5A4420", "#33260F"]);
      pen.shape([[homeX - 29, homeY - 24], [homeX, homeY - 50], [homeX + 29, homeY - 24]], ["#FFD98F", "#C98F3A"]);
      pen.box(homeX - 14, homeY - 17, 11, 11, 1.5, "#FFE9B8");
      pen.box(homeX + 3, homeY - 17, 11, 23, 1.5, "#FFE9B8");

      const share = (time / 9) % 1;
      const [busX, busY] = at(share * 0.94);
      const bus = wide / 26;
      pen.glow(busX, busY - 12 * bus, 34 * bus, "#FFF0CF", 0.55);
      pen.box(busX - 10 * bus, busY - 14 * bus, 20 * bus, 27 * bus, 5 * bus, ["#FFF3D6", INK.amber]);
      pen.box(busX - 7 * bus, busY - 10 * bus, 14 * bus, 7 * bus, 2 * bus, "#3A2A0E");

      places.forEach(({ label, reason, x, y }, index) => {
        const shown = pop(time, 0.3 + index * Math.min(0.25, 1.2 / stops.length), 0.5);
        const alpha = clamp(shown);
        const lift = few ? y - 26 - 14 * (1 - shown) : y;
        if (few) pen.line([[x, y], [x, lift]], 3, INK.bright, alpha);
        else pen.line([[x + pin + 4, y], [left - 7, y]], 1, INK.amber, 0.3 * alpha);
        pen.circle(x, lift, pin, [INK.amber, "#E89B2E"], alpha);
        pen.circle(x, lift, pin * 0.38, INK.black, alpha);
        if (lined) {
          pen.text(label, left, y + letters * 0.35, { size: letters, ink: INK.bright, bold: true }, alpha);
          pen.text(reason, second, y + letters * 0.35, { size: letters, ink: "#B5B5B5" }, alpha, 290 - second);
          return;
        }
        const lines = few ? twoLines(reason) : [reason];
        const top = few ? y - 6 - lines.length * 8 : y - 3;
        pen.text(label, left, top, { size: few ? 18 : 15.5, ink: INK.bright, bold: true }, alpha);
        lines.forEach((line, row) => pen.text(line, left, top + (few ? 20 : 17) + row * 17, { size: few ? 14 : 13, ink: "#C4C4C4" }, alpha, 158));
      });
    },
  };
}
