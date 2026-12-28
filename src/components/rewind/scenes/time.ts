import type { Rewind } from "@/utils/rewind";
import { clamp, INK, mix, rise, type Dot, type Point, type Scene } from "./pen";
import { studentHead } from "./student";

const TURN = Math.PI * 2;
const clock = (minute: number) => `${Math.floor(minute / 60) % 12 || 12}:${String(minute % 60).padStart(2, "0")}`;
export const timeText = (minute: number) => `${clock(minute)}\u00a0${minute < 720 ? "am" : "pm"}`;

/** Landing dots spread evenly over a circle. */
export const blob = (x: number, y: number, radius: number, color: string, count = 80): Dot[] =>
  Array.from({ length: count }, (_, index): Dot => {
    const away = Math.sqrt(index / count) * radius;
    return [x + away * Math.cos(index * 2.4), y + away * Math.sin(index * 2.4), 4, color];
  });

/** The most bunked time: asleep while the sun and the bedside clock both show it. */
export function bedScene({ times }: Rewind): Scene {
  const [{ minute }] = times;
  const day = clamp((minute - 420) / 660);
  const sunX = 78 + day * 144;
  const sunY = 150 - Math.sin(day * Math.PI) * 78;
  const late = minute >= 960;
  return {
    tint: "#F2645A",
    dots: [...blob(sunX, sunY, 40, "#FFD98A"), ...blob(110, 330, 70, "#7D6BD6")],
    draw: (pen, time) => {
      const y = mix(186, sunY, rise(time, 0, 1.5));
      // The window
      pen.box(44, 26, 212, 164, 12, "#5A3A34");
      pen.box(52, 34, 196, 148, 6, late ? ["#6B4B8F", "#FF9A6B"] : ["#5FA8E8", "#FFD9A0"]);
      for (let ray = 0; ray < 12; ray += 1) {
        const angle = (ray / 12) * TURN + time * 0.15;
        pen.line([27, 34].map((away): Point => [sunX + away * Math.cos(angle), y + away * Math.sin(angle)]), 3, "#FFF0B8", 0.9);
      }
      pen.glow(sunX, y, 62, "#FFF3C4", 0.8);
      pen.circle(sunX, y, 21, ["#FFFBE8", INK.amber]);
      const hills = Array.from({ length: 29 }, (_, index): Point => [52 + index * 7, 164 - 8 * Math.sin(index * 0.4)]);
      pen.shape([...hills, [248, 182], [52, 182]], ["#4E9A7F", "#2B6152"]);
      pen.box(147, 34, 6, 148, 0, "#5A3A34");
      pen.box(38, 184, 224, 10, 4, "#7A5148");
      pen.shape([[60, 194], [240, 194], [285, 392], [15, 392]], ["#FFD9A033", "#FFD9A000"], 0.6);
      // The bed
      pen.box(8, 252, 13, 140, 5, "#7A5148");
      pen.box(14, 340, 196, 34, 8, "#5A3A34");
      pen.box(16, 318, 192, 30, 10, "#E9E2F5");
      pen.box(20, 290, 66, 34, 15, ["#FFFFFF", "#CFC5E6"]);
      const breath = Math.sin(time * 1.6) * 3;
      studentHead(pen, 62, 290, 19, "asleep", time);
      const blanket = Array.from({ length: 31 }, (_, index): Point => (
        [72 + index * 4.6, 322 - Math.sin((index / 30) * Math.PI) ** 0.6 * (42 + breath)]
      ));
      pen.shape([...blanket, [212, 350], [72, 350]], ["#9A86F0", "#5B48B0"]);
      for (let index = 0; index < 3; index += 1) {
        const share = (time * 0.35 + index / 3) % 1;
        const look = { size: 13 + share * 15, ink: "#FFFFFF", bold: true };
        pen.text("z", 84 + share * 34 + Math.sin(share * 7) * 5, 268 - share * 58, look, Math.sin(share * Math.PI));
      }
      // The clock
      pen.box(219, 330, 66, 62, 6, "#5A3A34");
      pen.box(226, 352, 52, 3, 1, "#3B2420");
      pen.glow(248, 300, 70, "#FF4B3E", 0.35 + 0.1 * Math.sin(time * 4));
      pen.box(200, 276, 92, 52, 10, ["#2A2A2E", "#121214"]);
      pen.box(206, 282, 80, 40, 6, "#1A0504");
      pen.text(clock(minute), 246, 313, { size: 31, ink: Math.sin(time * 6) > -0.6 ? "#FF5A4C" : "#7A221C", bold: true, align: "center" });
      pen.line([[-20, 392], [320, 392]], 2, "#4A2F2A");
    },
  };
}
