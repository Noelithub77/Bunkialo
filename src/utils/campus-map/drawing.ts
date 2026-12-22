import type { CampusPoint } from "@/types";

/** Turns a floor position and a height above the floor into a screen position. */
export type Projection = (x: number, y: number, z?: number) => CampusPoint;

export type Tilt = { xx: number; xy: number; yx: number; yy: number };

/** Low view for stacked floors, and a turned, steeper view for reading one floor. */
export const STACK_TILT: Tilt = { xx: 0.9, xy: -0.42, yx: 0.2, yy: 0.7 };
export const FLOOR_TILT: Tilt = { xx: 0.84, xy: -0.5, yx: 0.3, yy: 0.74 };

export const projection = (tilt: Tilt, scale: number, left: number, top: number): Projection =>
  (x, y, z = 0) => [
    left + (x * tilt.xx + y * tilt.xy) * scale,
    top + (x * tilt.yx + y * tilt.yy) * scale - z * scale,
  ];

/** Floor position under a screen point, at a given height. */
export function unproject(tilt: Tilt, [px, py]: CampusPoint, z = 0): CampusPoint {
  const y0 = py + z;
  const det = tilt.xx * tilt.yy - tilt.xy * tilt.yx;
  return [(px * tilt.yy - y0 * tilt.xy) / det, (y0 * tilt.xx - px * tilt.yx) / det];
}

const n = (value: number) => value.toFixed(1);
const at = ([x, y]: CampusPoint) => `${n(x)} ${n(y)}`;

const toward = (from: CampusPoint, to: CampusPoint, distance: number): CampusPoint => {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const t = Math.min(distance, length / 2.2) / length;
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
};

export const polygon = (points: CampusPoint[]) => `M${points.map(at).join("L")}Z`;

export const roundedPolygon = (points: CampusPoint[], radius: number) =>
  `${points.map((corner, index) => {
    const before = points[(index + points.length - 1) % points.length];
    const after = points[(index + 1) % points.length];
    return `${index ? "L" : "M"}${at(toward(corner, before, radius))}Q${at(corner)} ${at(toward(corner, after, radius))}`;
  }).join("")}Z`;

/** A line with softened corners, for walking routes. */
export function roundedLine(points: CampusPoint[], radius: number) {
  if (!points.length) return "";
  const corners = points.slice(1, -1).map((corner, index) =>
    `L${at(toward(corner, points[index], radius))}Q${at(corner)} ${at(toward(corner, points[index + 2], radius))}`,
  );
  return `M${at(points[0])}${corners.join("")}L${at(points[points.length - 1])}`;
}

export interface Block {
  /** Left, front and right walls, back to front. */
  walls: [left: string, front: string, right: string];
  top: string;
  center: CampusPoint;
}

export const circle = (x: number, y: number, radius: number) =>
  `M${x - radius} ${y}a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0 ${-2 * radius} 0Z`;

type Box = { x: number; y: number; width: number; height: number };

/** A raised room. Zero height gives a flat outline. */
export function block(project: Projection, box: Box, height: number, inset: number, radius: number): Block {
  const x0 = box.x + inset;
  const y0 = box.y + inset;
  const x1 = box.x + box.width - inset;
  const y1 = box.y + box.height - inset;
  const corners: CampusPoint[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const wall = (a: number, b: number) => polygon([
    project(...corners[a], height), project(...corners[b], height),
    project(...corners[b]), project(...corners[a]),
  ]);
  return {
    walls: [wall(0, 3), wall(3, 2), wall(1, 2)],
    top: roundedPolygon(corners.map(([x, y]) => project(x, y, height)), radius),
    center: project((x0 + x1) / 2, (y0 + y1) / 2, height),
  };
}

export const boxCorners = ([x, y, width, height]: [number, number, number, number]): CampusPoint[] =>
  [[x, y], [x + width, y], [x + width, y + height], [x, y + height]];

export function bounds(points: CampusPoint[]) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}
