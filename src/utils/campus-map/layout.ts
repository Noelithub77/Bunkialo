import { floors } from "@/data/campus-map";
import type { CampusFloor, CampusFloorId, CampusPoint } from "@/types";
import { bounds, projection, STACK_TILT, type Projection } from "./drawing";

export const STACK_WIDTH = 360;
const TOP = 14;
// Space on the left for floor names, and on the right for the stairs between floors.
const LABEL_ROOM = 48;
const LINK_ROOM = 22;

export interface PlacedFloor {
  floor: CampusFloor;
  project: Projection;
  left: number;
  top: number;
  width: number;
  height: number;
  label: { x: number; y: number };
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
    const scale = Math.min(maxScale, (STACK_WIDTH - LABEL_ROOM - LINK_ROOM) / flat.width);
    const width = flat.width * scale;
    above = flat.height * scale;
    const left = front ? 4 : STACK_WIDTH - width - (paired ? 4 : LINK_ROOM);
    return {
      floor, left, top, width, height: above,
      project: projection(STACK_TILT, scale, left - flat.left * scale, top - flat.top * scale),
      label: front ? { x: 4, y: top - 28 } : { x: paired ? 66 : 2, y: top + (paired ? 26 : 20) },
    };
  });
  return { placed, height: Math.max(...placed.map((item) => item.top + item.height)) + 16 };
}

/** Center of the chip naming a stairs, lift or bridge line, clear of the start and end tags. */
export function chipCenter(
  from: CampusPoint, to: CampusPoint, between: boolean, width: number, tags: (CampusPoint | null)[],
): CampusPoint {
  const [upper, lower] = from[1] < to[1] ? [from, to] : [to, from];
  // The line between buildings passes the floors behind, so its chip sits toward the front end.
  const t = between ? 0.6 : 0.5;
  const y = upper[1] + (lower[1] - upper[1]) * t;
  const clamp = (x: number) => Math.min(STACK_WIDTH - width / 2 - 2, Math.max(width / 2 + 2, x));
  let x = clamp(upper[0] + (lower[0] - upper[0]) * t + 6);
  for (const tag of tags) {
    // A tag is about 44 wide and stands 26 above its room.
    if (!tag || Math.abs(tag[0] - x) > 24 + width / 2 || y < tag[1] - 40 || y > tag[1] + 14) continue;
    const beside = tag[0] + 26 + width / 2;
    x = clamp(beside) === beside ? beside : clamp(tag[0] - 26 - width / 2);
  }
  return [x, y];
}
