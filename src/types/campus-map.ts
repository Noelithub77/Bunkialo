export type CampusBuildingId = "old" | "new" | "admin";

export type CampusFloorId =
  | "AA" | "AB" | "AC"
  | "BA" | "BB" | "BC" | "BD"
  | "CAB1" | "CAB2" | "CAB3";

export type CampusRoomKind =
  | "cabin" | "class" | "lab" | "office" | "food"
  | "washroom" | "stairs" | "lift" | "water" | "exit"
  | "pond" | "open";

export type CampusPoint = [x: number, y: number];

/** Positions are in building units, so floors of one building line up. */
export type CampusRoomRow = [
  id: string,
  number: string,
  name: string,
  kind: CampusRoomKind,
  x: number,
  y: number,
  width: number,
  height: number,
  /** Index of the corridor node outside the door. */
  node: number,
];

export interface CampusFloorPlan {
  walls: CampusPoint[];
  yards: [x: number, y: number, width: number, height: number][];
  rooms: CampusRoomRow[];
  nodes: CampusPoint[];
  paths: [from: number, to: number][];
}

export interface CampusFloor extends CampusFloorPlan {
  id: CampusFloorId;
  building: CampusBuildingId;
  /** Room prefix, such as AA or CAB. */
  prefix: string;
  code: string;
  level: string;
}

export interface CampusRoom {
  id: string;
  floor: CampusFloorId;
  number: string;
  name: string;
  kind: CampusRoomKind;
  x: number;
  y: number;
  width: number;
  height: number;
  node: number;
}

export type CampusLinkKind = "stairs" | "lift" | "bridge" | "outside";

export interface CampusLink {
  kind: CampusLinkKind;
  stops: Partial<Record<CampusFloorId, number>>;
}

/** Somewhere to start from or go to. A hall with two doors lists both rooms. */
export interface CampusPlace {
  id: string;
  title: string;
  /** Short room code shown beside the title. */
  tag: string;
  roomIds: string[];
}

export interface CampusRouteLeg {
  floor: CampusFloorId;
  points: CampusPoint[];
}

export interface CampusRoute {
  legs: CampusRouteLeg[];
  /** links[i] joins legs[i] to legs[i + 1]. */
  links: CampusLinkKind[];
  fromRoom: string;
  toRoom: string;
}
