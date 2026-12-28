import type { Rewind } from "@/utils/rewind";
import { clamp, INK, mix, rise, type Pen, type Point, type Scene } from "./pen";
import { arc, SKIN, studentHead } from "./student";
import { blob, timeText } from "./time";

const DESK = 334;
const SLEEVE = "#7F6BDD";
const half = (minute: number) => Math.round(minute / 30) * 30;

/** A cobweb where the desk meets its leg, with its spider. */
function cobweb(pen: Pen, time: number, grown: number) {
  const threads = [0, 0.4, 0.8, 1.2, 1.57];
  const at = (angle: number, away: number): Point => [244 - away * Math.cos(angle), DESK + 15 + away * Math.sin(angle)];
  for (const angle of threads) pen.line([at(angle, 0), at(angle, 46)], 1.2, "#FFFFFF", 0.45 * grown);
  for (const away of [16, 28, 40]) {
    const ring = threads.flatMap((angle, index) => (index ? [at((angle + threads[index - 1]) / 2, away * 0.88), at(angle, away)] : [at(angle, away)]));
    pen.line(ring, 1.2, "#FFFFFF", 0.45 * grown);
  }
  const y = DESK + 38 + Math.sin(time * 0.9) * 7;
  pen.line([[180, DESK + 15], [180, y]], 1.2, "#FFFFFF", 0.45 * grown);
  for (const side of [-1, 1]) {
    for (const leg of [-3, 0, 3]) pen.line([[180, y], [180 + side * 7, y - 3 + leg], [180 + side * 9, y + 2 + leg]], 1.3, "#A79BD6", grown);
  }
  pen.circle(180, y, 4.2, "#A79BD6", grown);
}

/** The longest wait between two classes. The student goes grey while the clock runs through it. */
export function waitingScene({ from, to }: NonNullable<Rewind["wait"]>): Scene {
  return {
    tint: "#8B5CF6",
    dots: [...blob(150, 200, 42, SKIN), ...blob(150, 290, 56, "#7D6BD6")],
    draw: (pen, time) => {
      const grown = rise(time, 0.3, 3.4);
      pen.glow(150, 210, 180, "#8B5CF6", 0.35);
      // The clock on the wall, and what the student is waiting for
      const [X, Y] = [66, 78];
      const hand = (share: number, length: number): Point => [X + length * Math.sin(share * Math.PI * 2), Y - length * Math.cos(share * Math.PI * 2)];
      const now = mix(half(from), half(to), grown);
      pen.circle(X, Y, 42, "#4A3F78");
      pen.circle(X, Y, 36, ["#F5F0FF", "#CFC5E6"]);
      for (let mark = 0; mark < 12; mark += 1) pen.line([hand(mark / 12, 32), hand(mark / 12, mark % 3 ? 29 : 26)], mark % 3 ? 1.6 : 2.6, "#4A3F78");
      pen.line([[X, Y], hand(now / 720, 17)], 4.5, "#2A2050");
      pen.line([[X, Y], hand(now / 60, 26)], 3, "#2A2050");
      pen.line([[160, 48], [214, 30], [268, 48]], 1.8, "#6B5CA8");
      pen.circle(214, 30, 3, "#6B5CA8");
      pen.box(146, 48, 136, 62, 9, ["#3A2F66", "#241C44"]);
      pen.text("Next class", 214, 70, { size: 13.5, ink: "#B9ADD6", align: "center" });
      pen.text(timeText(half(to)), 214, 97, { size: 24, ink: INK.amber, bold: true, align: "center" });

      // Slumped at the desk, sinking a little with every breath
      const sink = 7 * grown + Math.sin(time * 1.2) * 1.8;
      const [headX, headY] = [152, 208 + sink];
      const lean = 0.13;
      pen.box(138, headY + 28, 26, 32, 8, "#D39A74");
      pen.shape([
        ...arc(124, 282 + sink * 0.6, 30, Math.PI, Math.PI * 1.5, 8), ...arc(178, 282 + sink * 0.6, 30, Math.PI * 1.5, Math.PI * 2, 8), [204, DESK + 2], [98, DESK + 2],
      ], ["#9A86F0", "#5B48B0"]);
      studentHead(pen, headX, headY, 40, "tired", time, lean);
      pen.shape(arc(headX, headY - 2, 44.4, lean + Math.PI * 0.95, lean + Math.PI * 2, 15), "#DAD3EC", 0.92 * clamp(grown * 1.5 - 0.5));

      // The beard follows the jaw from ear to ear and leaves the cheeks free
      const at = (across: number, down: number): Point => [
        headX + across * Math.cos(lean) - down * Math.sin(lean) * 0.4, headY + across * Math.sin(lean) + down,
      ];
      const length = 84 * grown;
      const outer = Array.from({ length: 25 }, (_, index): Point => {
        const angle = (index / 24) * Math.PI;
        const deep = Math.sin(angle);
        return at(39.5 * Math.cos(angle) * (1 - 0.12 * grown * deep) + Math.sin(time * 1.3) * 3 * grown * deep ** 3, 6 + 35 * deep + length * deep ** 2.6);
      });
      const inner = Array.from({ length: 17 }, (_, index): Point => {
        const angle = Math.PI - (index / 16) * Math.PI;
        const deep = Math.sin(angle);
        // Up again in the middle, where the moustache is
        return at(36 * Math.cos(angle), 6 + 20 * Math.sin(Math.min(angle, Math.PI - angle) * 2) * 0.75 + 12 * deep ** 4);
      });
      const beard = [...outer, ...inner];
      pen.shape(beard, "#3A2822", clamp(grown * 5) * 0.95);
      pen.shape(beard, ["#F7F3FF", "#B9ADD6"], clamp(grown * 1.5 - 0.5));
      for (const side of [-15, 0, 15]) {
        pen.line([at(side, 40), at(side * 0.75, 46 + length * 0.35), at(side * 0.4, 46 + length * 0.7)], 1.8, "#9E90C4", 0.7 * clamp(grown * 2 - 1));
      }
      pen.line([at(-8, 27), at(0, 25), at(8, 27)], 3, "#7A4436");

      // One arm along the desk, the other holding up the cheek
      const [palmX, palmY] = at(37, 19);
      pen.line([[108, 290 + sink * 0.6], [84, DESK - 10], [140, DESK - 9]], 19, SLEEVE);
      pen.circle(148, DESK - 9, 9.5, SKIN);
      pen.line([[194, 288 + sink * 0.6], [232, DESK - 11], [palmX + 11, palmY + 24]], 19, SLEEVE);
      pen.line([[palmX + 8, palmY + 14], [palmX + 2, palmY - 3]], 17, SKIN);
      const tap = Math.max(0, Math.sin(time * 7)) * (Math.sin(time * 0.9) > 0 ? 4 : 0);
      pen.line([[150, DESK - 9], [163, DESK - 6 - tap]], 5, SKIN);

      // The desk, with a cold coffee and a vine up its leg
      pen.box(48, DESK - 24, 24, 24, 5, ["#FF9A8F", "#C94A40"]);
      pen.line(arc(47, DESK - 13, 7, Math.PI * 0.5, Math.PI * 1.5, 9), 3.2, "#C94A40");
      pen.box(26, DESK, 248, 15, 5, ["#B07A5E", "#8A5A46"]);
      for (const x of [44, 244]) pen.box(x, DESK + 15, 12, 50, 2, "#5A3A34");
      cobweb(pen, time, clamp(grown * 1.4 - 0.4));
      const vine = Array.from({ length: 16 }, (_, index): Point => [50 + Math.sin(index * 0.75) * 10, 398 - index * 4]).slice(0, Math.max(2, Math.round(16 * grown)));
      pen.line(vine, 3.2, "#3F9A78");
      vine.forEach(([x, y], index) => {
        if (index % 4 !== 2) return;
        const side = index % 8 === 2 ? 1 : -1;
        pen.shape([[x, y], [x + side * 8, y - 8], [x + side * 16, y - 4], [x + side * 9, y + 2]], "#6BC79C");
      });
      pen.line([[-20, 399], [320, 399]], 2, "#3A2F5C");
    },
  };
}
