import { clamp, HEIGHT, mix, noise, WIDTH, type Dot, type Pen, type Scene } from "./pen";

const FLIGHT = 0.95;
const FLYING = 240;
/** Far enough in for every scene to have settled. */
export const SETTLED = 4;

const parts = (color: string) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
const blend = (from: string, to: string, share: number) => {
  const target = parts(to);
  return `#${parts(from).map((part, index) => Math.round(mix(part, target[index], share)).toString(16).padStart(2, "0")).join("")}`;
};
const pick = (dots: Dot[], index: number) => dots[Math.floor((index * dots.length) / FLYING)];

/** One frame: the old scene breaks into dots, and the dots land as the new one. */
export function drawFrame(pen: Pen, scene: Scene, before: Scene | null, time: number, width: number, height: number) {
  const reveal = clamp((time - 0.62) / 0.33);
  if (before && time < 0.22) {
    pen.opacity = 1 - time / 0.22;
    before.draw(pen, SETTLED);
  }
  pen.opacity = 1;
  pen.glow(WIDTH / 2, HEIGHT / 2, Math.max(width, height * 0.62) * 0.72, scene.tint, 0.26);
  if (time < FLIGHT) {
    pen.opacity = clamp(time / 0.15) * (1 - reveal);
    for (let index = 0; index < FLYING; index += 1) {
      const land = pick(scene.dots, index);
      const leave = before ? pick(before.dots, index) : [WIDTH / 2, HEIGHT / 2, 0, land[3]] as const;
      const late = noise(index + 77) * 0.16;
      const share = clamp((time - late) / 0.62);
      const eased = share * share * (3 - 2 * share);
      const swing = Math.sin(share * Math.PI) * (noise(index + 13) - 0.5) * 90;
      pen.circle(
        mix(leave[0], land[0], eased) + swing, mix(leave[1], land[1], eased) - swing * 0.6, mix(leave[2], land[2], eased),
        blend(leave[3], land[3], eased),
      );
    }
  }
  pen.opacity = reveal;
  if (reveal) scene.draw(pen, Math.max(0, time - 0.62));
  pen.opacity = 1;
}

/** How much to enlarge the scene, and where it starts, so it fills the card above its words. */
export function fitScene(width: number, height: number, words: number) {
  const scale = Math.min(width / WIDTH, (height - words) / HEIGHT);
  return { scale, x: (width - WIDTH * scale) / 2, y: (height - words - HEIGHT * scale) / 2 };
}
