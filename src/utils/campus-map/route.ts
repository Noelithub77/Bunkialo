import { floors, links } from "@/data/campus-map";
import type {
  CampusBuildingId, CampusFloorId, CampusLinkKind, CampusPoint, CampusRoom, CampusRoute, CampusRouteLeg,
} from "@/types";
import { campusRooms } from "./places";

type Edge = { to: string; cost: number; link?: CampusLinkKind };

// Rough walking costs in building units, where a building is about 1000 long.
const LINK_COST: Record<CampusLinkKind, number> = { stairs: 140, lift: 140, bridge: 250, outside: 500 };

const nodeKey = (floor: CampusFloorId, index: number) => `${floor}:${index}`;

const corridor = new Map<string, { floor: CampusFloorId; point: CampusPoint }>(
  Object.values(floors).flatMap(({ id, nodes }) =>
    nodes.map((point, index) => [nodeKey(id, index), { floor: id, point }] as const),
  ),
);

let graph: Map<string, Edge[]> | null = null;

function campusGraph() {
  if (graph) return graph;
  const built = new Map<string, Edge[]>();
  const connect = (a: string, b: string, cost: number, link?: CampusLinkKind) => {
    built.set(a, [...(built.get(a) ?? []), { to: b, cost, link }]);
    built.set(b, [...(built.get(b) ?? []), { to: a, cost, link }]);
  };
  for (const { id, nodes, paths } of Object.values(floors)) {
    for (const [a, b] of paths) {
      const cost = Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]);
      connect(nodeKey(id, a), nodeKey(id, b), cost);
    }
  }
  for (const { kind, stops } of links) {
    const keys = Object.values(floors).flatMap(({ id }) => {
      const stop = stops[id];
      return stop === undefined ? [] : [nodeKey(id, stop)];
    });
    for (let index = 1; index < keys.length; index += 1) {
      connect(keys[index - 1], keys[index], LINK_COST[kind], kind);
    }
  }
  graph = built;
  return built;
}

const doorKey = (room: CampusRoom) => nodeKey(room.floor, room.node);

/** The point where the path meets the room, so the line stops at its edge. */
function threshold(room: CampusRoom): CampusPoint {
  const [x, y] = floors[room.floor].nodes[room.node];
  return [
    Math.min(Math.max(x, room.x), room.x + room.width),
    Math.min(Math.max(y, room.y), room.y + room.height),
  ];
}

const samePoint = (a: CampusPoint, b: CampusPoint) => a[0] === b[0] && a[1] === b[1];

/** Shortest walk between any door of the start and any door of the destination. */
export function findRoute(fromIds: string[], toIds: string[]): CampusRoute | null {
  const rooms = (ids: string[]) => ids.flatMap((id) => campusRooms.get(id) ?? []);
  const starts = rooms(fromIds);
  const ends = rooms(toIds);
  if (!starts.length || !ends.length || starts.some((room) => toIds.includes(room.id))) return null;

  const edges = campusGraph();
  const costs = new Map<string, number>();
  const previous = new Map<string, { key: string; link?: CampusLinkKind }>();
  const open = new Set<string>();
  for (const room of starts) {
    costs.set(doorKey(room), 0);
    open.add(doorKey(room));
  }
  const goals = new Set(ends.map(doorKey));
  let goal: string | null = null;
  while (open.size) {
    let key = "";
    let cost = Infinity;
    for (const candidate of open) {
      const value = costs.get(candidate) ?? Infinity;
      if (value < cost) { key = candidate; cost = value; }
    }
    open.delete(key);
    if (goals.has(key)) { goal = key; break; }
    for (const edge of edges.get(key) ?? []) {
      const next = cost + edge.cost;
      if (next >= (costs.get(edge.to) ?? Infinity)) continue;
      costs.set(edge.to, next);
      previous.set(edge.to, { key, link: edge.link });
      open.add(edge.to);
    }
  }
  if (!goal) return null;

  const steps: { key: string; link?: CampusLinkKind }[] = [];
  let first = goal;
  for (let back = previous.get(first); back; back = previous.get(first)) {
    steps.unshift({ key: first, link: back.link });
    first = back.key;
  }
  const legs: CampusRouteLeg[] = [];
  const crossed: CampusLinkKind[] = [];
  for (const { key, link } of [{ key: first, link: undefined }, ...steps]) {
    const spot = corridor.get(key);
    if (!spot) return null;
    const leg = legs[legs.length - 1];
    if (leg && !link) leg.points.push(spot.point);
    else {
      if (link) crossed.push(link);
      legs.push({ floor: spot.floor, points: [spot.point] });
    }
  }

  const fromRoom = starts.find((room) => doorKey(room) === first) ?? starts[0];
  const toRoom = ends.find((room) => doorKey(room) === goal) ?? ends[0];
  const entry = threshold(fromRoom);
  const exit = threshold(toRoom);
  if (!samePoint(entry, legs[0].points[0])) legs[0].points.unshift(entry);
  const finalLeg = legs[legs.length - 1];
  if (!samePoint(exit, finalLeg.points[finalLeg.points.length - 1])) finalLeg.points.push(exit);

  // Climbing past a floor is one flight of stairs, not a stop.
  for (let index = legs.length - 2; index > 0; index -= 1) {
    if (legs[index].points.length === 1 && crossed[index - 1] === crossed[index]) {
      legs.splice(index, 1);
      crossed.splice(index, 1);
    }
  }
  return { legs, links: crossed, fromRoom: fromRoom.id, toRoom: toRoom.id };
}

/** Floors of a route from top to bottom, with the bridge side of each building facing the other. */
export function stackFloors(route: CampusRoute): CampusFloorId[] {
  const order = Object.values(floors).map((floor) => floor.id);
  const used = route.legs.map((leg) => leg.floor);
  const groups = new Map<CampusBuildingId, CampusFloorId[]>();
  for (const id of order.reverse()) {
    if (!used.includes(id)) continue;
    const { building } = floors[id];
    groups.set(building, [...(groups.get(building) ?? []), id]);
  }
  const start = groups.get(floors[used[0]].building) ?? [];
  const rest = [...groups.values()].filter((group) => group !== start).flat();
  const options = [[...start, ...rest], [...rest, ...start]];
  const travel = (stack: CampusFloorId[]) => used.slice(1).reduce(
    (sum, id, index) => sum + Math.abs(stack.indexOf(id) - stack.indexOf(used[index])), 0,
  );
  return travel(options[1]) < travel(options[0]) ? options[1] : options[0];
}

export const buildingFloors = (building: CampusBuildingId): CampusFloorId[] =>
  Object.values(floors).filter((floor) => floor.building === building).map((floor) => floor.id).reverse();
