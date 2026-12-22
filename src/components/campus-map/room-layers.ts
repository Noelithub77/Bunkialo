import type { CampusFloor } from "@/types";
import { block, type Projection } from "@/utils/campus-map/drawing";
import { roomHeight, type BlockColors, type MapPalette } from "./palette";

export const ROOM_HEIGHT = 24;

/** Raised rooms of a floor. Rooms of a colour share a path to keep the drawing light. */
export function roomLayers(
  floor: CampusFloor, project: Projection, starts: string[], goals: string[], palette: MapPalette,
) {
  const groups = new Map<BlockColors, { front: string; side: string; top: string }>();
  for (const [id, , , kind, x, y, width, height] of floor.rooms) {
    const colors = goals.includes(id) ? palette.goal : starts.includes(id) ? palette.start : palette.blocks[kind];
    const raised = roomHeight(kind, ROOM_HEIGHT);
    if (!raised) continue;
    const { walls: [left, front, right], top } = block(project, { x, y, width, height }, raised, 3.5, 1);
    const group = groups.get(colors) ?? { front: "", side: "", top: "" };
    groups.set(colors, { side: group.side + left + right, front: group.front + front, top: group.top + top });
  }
  return [...groups];
}
