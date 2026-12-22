import { floors } from "@/data/campus-map";
import type { CampusBuildingId, CampusFloor, CampusFloorId, CampusPoint } from "@/types";
import { bounds, projection, STACK_TILT, type Projection } from "./drawing";

export const STACK_WIDTH = 360;
// Leaves room for a name tag above the back rooms of the top floor.
const TOP = 30;
// Space beside a single building for its rail, and for the stairs between floors.
const RAIL_ROOM = 94;
const LINK_ROOM = 10;
const RAIL_INSET = 22;
// Half the length of a rail that fits a building name.
const NAME_HALF = 42;

type Box = { left: number; right: number; top: number; bottom: number };

export interface PlacedFloor {
  floor: CampusFloor;
  project: Projection;
  left: number;
  top: number;
  width: number;
  height: number;
  /** Where the floor sits on its building's rail. */
  stopY: number;
  labelBox: Box;
}

/** A line beside a building with a stop for each floor. */
export interface Rail {
  building: CampusBuildingId;
  side: "left" | "right";
  x: number;
  top: number;
  bottom: number;
}

/**
 * Stacks one building, or stands two on their real sides of the bridge: the first building
 * behind on the right, the second in front on the left. Expects floors from `stackFloors`.
 */
export function layoutFloors(ids: CampusFloorId[]) {
  const back = floors[ids[0]]?.building;
  const paired = ids.some((id) => floors[id].building !== back);
  const maxScale = paired ? 0.2 : 0.26;
  const step = paired ? 152 : 134;
  let top = TOP;
  let above = 0;
  const placed = ids.map((id, index): PlacedFloor => {
    const floor = floors[id];
    const front = floor.building !== back;
    // The slabs slant past each other, so the front building can start beside the one behind.
    if (index) top += front && floors[ids[index - 1]].building === back ? Math.max(94, above - 19) : Math.max(step, above + 16);
    const flat = bounds(floor.walls.map(([x, y]) => projection(STACK_TILT, 1, 0, 0)(x, y)));
    const scale = Math.min(maxScale, (STACK_WIDTH - (paired ? 8 : RAIL_ROOM + LINK_ROOM)) / flat.width);
    const width = flat.width * scale;
    above = flat.height * scale;
    const left = front ? 4 : STACK_WIDTH - width - (paired ? 4 : LINK_ROOM);
    // Low enough beside the front building to clear the line to the building behind.
    const stopY = top + (front ? 106 : 29);
    const side = front
      ? { left: STACK_WIDTH - RAIL_INSET - 72, right: STACK_WIDTH - RAIL_INSET }
      : { left: RAIL_INSET, right: RAIL_INSET + 72 };
    return {
      floor, left, top, width, height: above, stopY,
      labelBox: { ...side, top: stopY - 11, bottom: stopY + 11 },
      project: projection(STACK_TILT, scale, left - flat.left * scale, top - flat.top * scale),
    };
  });
  const rails = [...new Set(placed.map(({ floor }) => floor.building))].map((building): Rail => {
    const stops = placed.filter(({ floor }) => floor.building === building).map(({ stopY }) => stopY);
    const middle = (stops[0] + stops[stops.length - 1]) / 2;
    const half = Math.max(NAME_HALF, stops[stops.length - 1] - middle + 22);
    const side = building === back ? "left" : "right";
    return {
      building, side, x: side === "left" ? RAIL_INSET : STACK_WIDTH - RAIL_INSET, top: middle - half, bottom: middle + half,
    };
  });
  return { placed, rails, height: Math.max(...placed.map((item) => item.top + item.height)) + 16 };
}

export interface TagSpot {
  name: string;
  at: CampusPoint;
  /** Limits that keep a tag off the floor names. */
  minX?: number;
  maxX?: number;
}

export interface PlacedTag extends TagSpot {
  width: number;
  /** Pill center, measured from the room it points at. */
  center: number;
  /** Extra height that keeps it clear of the other tag. */
  lift: number;
}

export const TAG_FONT = 11.5;
const TAG_TOP = 26;
const TAG_LIMIT = 26;

// SVG text cannot be measured before drawing, so bold letters are estimated by shape.
const letterWidth = (letter: string) =>
  /[ .,'ijltfrI]/.test(letter) ? 0.36 : /[mwMW]/.test(letter) ? 0.9 : /[A-Z0-9]/.test(letter) ? 0.68 : 0.59;

/** Sizes the name tags at both ends of a walk, inside the drawing and clear of each other. */
export function placeTags(
  start: TagSpot | null, end: TagSpot | null, scale: number, maxX: number,
): { start: PlacedTag | null; end: PlacedTag | null } {
  const fit = (spot: TagSpot | null): PlacedTag | null => {
    if (!spot) return null;
    const name = spot.name.length > TAG_LIMIT ? `${spot.name.slice(0, TAG_LIMIT - 1).trimEnd()}…` : spot.name;
    const width = [...name].reduce((sum, letter) => sum + letterWidth(letter) * TAG_FONT, 0) + 18;
    const x = spot.at[0] / scale;
    const middle = Math.max(width / 2 + (spot.minX ?? 2) / scale, Math.min((spot.maxX ?? maxX - 2) / scale - width / 2, x));
    return { name, at: spot.at, width, center: middle - x, lift: 0 };
  };
  const tags = { start: fit(start), end: fit(end) };
  if (tags.start && tags.end) {
    const [upper, lower] = tags.start.at[1] <= tags.end.at[1] ? [tags.start, tags.end] : [tags.end, tags.start];
    const across = Math.abs((upper.at[0] - lower.at[0]) / scale + upper.center - lower.center);
    const down = (lower.at[1] - upper.at[1]) / scale;
    if (across < (upper.width + lower.width) / 2 + 3) upper.lift = Math.max(0, 23 - down);
  }
  return tags;
}

export const tagBox = ({ at: [x, y], center, width, lift }: PlacedTag): Box => ({
  left: x + center - width / 2, right: x + center + width / 2, top: y - TAG_TOP - lift, bottom: y,
});

/** Center of the chip naming a stairs, lift or bridge line, clear of the names on the map. */
export function chipCenter(
  from: CampusPoint, to: CampusPoint, between: boolean, width: number, names: Box[],
): CampusPoint {
  const [upper, lower] = from[1] < to[1] ? [from, to] : [to, from];
  const spot = (t: number): CampusPoint => [
    Math.min(STACK_WIDTH - width / 2 - 2, Math.max(width / 2 + 2, upper[0] + (lower[0] - upper[0]) * t + 6)),
    upper[1] + (lower[1] - upper[1]) * t,
  ];
  const covered = ([x, y]: CampusPoint) => names.some((name) =>
    x + width / 2 + 2 > name.left && x - width / 2 - 2 < name.right && y + 14 > name.top && y - 14 < name.bottom);
  // The line between buildings passes the floors behind, so its chip sits toward the front end.
  const spots = (between ? [0.6, 0.7, 0.5, 0.8, 0.4, 0.3] : [0.5, 0.6, 0.4, 0.7, 0.3, 0.8]).map(spot);
  return spots.find((point) => !covered(point)) ?? spots[0];
}
