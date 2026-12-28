export const WIDTH = 300;
export const HEIGHT = 420;

export type Point = readonly [x: number, y: number];
/** One colour, or a fade from top to bottom of the drawn shape. */
export type Ink = string | readonly [top: string, bottom: string];
export interface TextLook { size: number; ink: string; bold?: boolean; align?: "left" | "center" | "right" }

/** The few strokes every scene is drawn with. Skia draws them on Android and a canvas on the web. */
export interface Pen {
  /** Multiplies the alpha of everything drawn after it. */
  opacity: number;
  circle: (x: number, y: number, radius: number, ink: Ink, alpha?: number) => void;
  /** Light that fades out towards its edge. */
  glow: (x: number, y: number, radius: number, color: string, alpha: number) => void;
  box: (x: number, y: number, width: number, height: number, corner: number, ink: Ink, alpha?: number) => void;
  line: (points: readonly Point[], width: number, color: string, alpha?: number) => void;
  shape: (points: readonly Point[], ink: Ink, alpha?: number) => void;
  /** Shortened with dots when it would be wider than `room`. */
  text: (text: string, x: number, y: number, look: TextLook, alpha?: number, room?: number) => void;
}

export type Dot = readonly [x: number, y: number, radius: number, color: string];

export interface Scene {
  /** The soft light behind the scene. */
  tint: string;
  /** Where the flying dots land before they turn into the scene. */
  dots: Dot[];
  /** `time` is in seconds since the scene appeared. */
  draw: (pen: Pen, time: number) => void;
}

export const INK = {
  amber: "#FFC562", red: "#FF7A70", teal: "#7ADBC8", blue: "#5FB0FF", violet: "#A78BFA",
  bright: "#FAFAFA", soft: "#A3A3A3", dim: "#3A3A3A", faint: "#1C1C1C", black: "#000000",
} as const;

export const clamp = (value: number) => Math.min(1, Math.max(0, value));
/** 0 to 1 over `length` seconds from `start`, slowing down at the end. */
export const rise = (time: number, start: number, length: number) => 1 - (1 - clamp((time - start) / length)) ** 3;
/** Like `rise`, but goes a little too far and settles. */
export const pop = (time: number, start: number, length: number) => {
  const left = clamp((time - start) / length) - 1;
  return 1 + 2.4 * left ** 3 + 1.4 * left ** 2;
};
export const mix = (from: number, to: number, share: number) => from + (to - from) * share;
/** A steady random number from 0 to 1, so a scene looks the same every time. */
export const noise = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
};
