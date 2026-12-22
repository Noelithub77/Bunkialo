import { buildings, floors } from "@/data/campus-map";
import type { CampusFloorId, CampusLinkKind, CampusPlace, CampusRoute, LivePicture } from "@/types";
import { bounds, projection, roundedLine, roundedPolygon, STACK_TILT } from "@/utils/campus-map/drawing";
import { buildingFloors, findRoute } from "@/utils/campus-map/route";
import { mapPalette, type MapPalette } from "./palette";
import { roomLayers } from "./room-layers";

const WIDTH = 360;
const HEIGHT = 200;
const SIDE = 8;
// The stops of the walk sit in a row above the floor.
const ROW = 22;
const ROW_SPACE = 44;
const FOOTROOM = 12;
const NAME_SIZE = 14;
const STOP_SIZE = 12;

const STOP_NAMES: Record<CampusLinkKind, string> = { bridge: "Bridge", lift: "Lift", stairs: "Stairs", outside: "Walk" };

const pill = (center: number, width: number, height: number) => {
  const radius = height / 2;
  const straight = width - height;
  return `M${center - straight / 2} ${ROW - radius}h${straight}a${radius} ${radius} 0 0 1 0 ${height}h${-straight}a${radius} ${radius} 0 0 1 0 ${-height}Z`;
};

const dot = (x: number, y: number, radius: number) =>
  `M${x - radius} ${y}a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0 ${-2 * radius} 0Z`;

/** The walk as a line in the colours of its buildings, with a stop for each lift, stairs or bridge. */
function stopRow({ legs, links }: CampusRoute, from: string, to: string, palette: MapPalette): Pick<LivePicture, "shapes" | "labels"> {
  // Bold text cannot be measured here, so room codes get a little spare width.
  const nameWidth = (name: string) => name.length * NAME_SIZE * 0.6;
  const goalWidth = nameWidth(to) + 20;
  const goal = WIDTH - 10 - goalWidth / 2;
  const left = nameWidth(from) + 28;
  const named = links.map((kind, index) => {
    const a = legs[index].floor;
    const b = legs[index + 1].floor;
    const order = buildingFloors(floors[a].building);
    const arrow = floors[a].building !== floors[b].building ? "→" : order.indexOf(b) < order.indexOf(a) ? "↑" : "↓";
    // Three stops fit only without their arrows.
    const name = links.length > 2 ? STOP_NAMES[kind] : `${STOP_NAMES[kind]} ${arrow}`;
    return { name, width: name.length * STOP_SIZE * 0.56 + 16 };
  });
  const taken = named.reduce((sum, { width }) => sum + width, 0);
  const gap = (goal - goalWidth / 2 - left - taken) / (links.length + 1);
  let edge = left;
  const stops = named.map(({ name, width }) => {
    const x = edge + gap + width / 2;
    edge = x + width / 2;
    return { name, width, x };
  });
  const xs = [left, ...stops.map(({ x }) => x), goal];
  return {
    shapes: [
      ...legs.map(({ floor }, index) => ({
        d: `M${xs[index]} ${ROW}L${xs[index + 1]} ${ROW}`, stroke: palette.buildings[floors[floor].building], width: 4.5,
      })),
      { d: dot(left, ROW, 5.5), fill: palette.hollow, stroke: palette.start.top, width: 3 },
      ...stops.map(({ x, width }) => ({
        d: pill(x, width, 23), fill: palette.blocks.stairs.top, stroke: palette.hollow, width: 4,
      })),
      { d: pill(goal, goalWidth, 27), fill: palette.goal.top },
    ],
    labels: [
      { x: 12, y: ROW + 5, text: from, size: NAME_SIZE, color: palette.start.top, plain: true },
      ...stops.map(({ x, name }) => ({
        x, y: ROW + 4.2, text: name, size: STOP_SIZE, color: palette.start.top, align: "center" as const, plain: true,
      })),
      { x: goal, y: ROW + 5, text: to, size: NAME_SIZE, color: palette.goal.ink, align: "center", plain: true },
    ],
  };
}

const floorPhrase = (id: CampusFloorId) => {
  const { level } = floors[id];
  return level === "Ground" ? "the ground floor" : `the ${level}`;
};

/** How to reach the last floor, such as "Lift down, then the bridge to new acad". */
export function walkSteps({ legs, links }: CampusRoute): string {
  if (!links.length) return "On the same floor";
  const steps = links.map((kind, index) => {
    const from = legs[index].floor;
    const to = legs[index + 1].floor;
    const { building } = floors[to];
    if (floors[from].building !== building) {
      const name = building === "admin" ? "the admin block" : buildings[building].toLowerCase();
      return kind === "outside" ? `walk over to ${name}` : `${index ? "the " : ""}${kind} to ${name}`;
    }
    const order = buildingFloors(building);
    const way = `${kind} ${order.indexOf(to) < order.indexOf(from) ? "up" : "down"}`;
    return index === links.length - 1 ? `${way} to ${floorPhrase(to)}` : way;
  });
  const text = steps.join(", then ");
  return text[0].toUpperCase() + text.slice(1);
}

/** The stops of a walk above the floor it ends on, with the way from where you come in to the room. */
export function walkPicture(from: CampusPlace, to: CampusPlace): { text: string; detail: string; picture: LivePicture } | null {
  const route = findRoute(from.roomIds, to.roomIds);
  if (!route) return null;
  const palette = mapPalette(true);
  const leg = route.legs[route.legs.length - 1];
  const floor = floors[leg.floor];

  const flat = bounds(floor.walls.map(([x, y]) => projection(STACK_TILT, 1, 0, 0)(x, y)));
  const scale = Math.min((WIDTH - 2 * SIDE) / flat.width, (HEIGHT - ROW_SPACE - FOOTROOM) / flat.height);
  const project = projection(
    STACK_TILT, scale,
    (WIDTH - flat.width * scale) / 2 - flat.left * scale,
    ROW_SPACE + (HEIGHT - ROW_SPACE - FOOTROOM - flat.height * scale) / 2 - flat.top * scale,
  );

  const layers = roomLayers(floor, project, from.roomIds, to.roomIds, palette);
  const way = roundedLine(leg.points.map(([x, y]) => project(x, y, 2)), 7);
  const shapes: LivePicture["shapes"] = [
    { d: roundedPolygon(floor.walls.map(([x, y]) => project(x, y, -22)), 6), fill: palette.slabSide },
    {
      d: roundedPolygon(floor.walls.map(([x, y]) => project(x, y)), 6),
      fill: palette.slab, stroke: palette.buildings[floor.building], width: 1.6,
    },
    ...layers.flatMap(([colors, { side, front }]) => [{ d: side, fill: colors.left }, { d: front, fill: colors.front }]),
    ...layers.map(([colors, { top }]) => ({ d: top, fill: colors.top })),
    // A black edge lifts the way off the rooms it passes.
    { d: way, stroke: palette.hollow, width: 8 },
    { d: way, stroke: palette.accent, width: 4.5 },
  ];

  // Without a lift or bridge the walk starts at a room on this floor, which is already white.
  if (route.links.length) shapes.push({ d: dot(...project(...leg.points[0], 2), 5), fill: palette.start.top, stroke: palette.hollow, width: 2 });
  const row = stopRow(route, from.tag, to.tag, palette);

  return {
    text: `${to.tag} · ${buildings[floor.building]}, ${floor.level}`,
    detail: walkSteps(route),
    picture: {
      width: WIDTH, height: HEIGHT, shapes: [...shapes, ...row.shapes],
      labels: [...row.labels, {
        x: 12, y: HEIGHT - 12, text: floor.level, size: 12.5, color: palette.buildings[floor.building],
      }],
    },
  };
}
