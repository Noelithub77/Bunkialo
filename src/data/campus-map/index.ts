import type { CampusBuildingId, CampusFloor, CampusFloorId, CampusLink } from "@/types";
import { floorPlans } from "./floors";

export const buildings = {
  old: "Old acad",
  new: "New acad",
  admin: "Admin",
} satisfies Record<CampusBuildingId, string>;

type FloorInfo = Pick<CampusFloor, "building" | "prefix" | "code" | "level">;

// Levels follow the first digit of the room numbers, as people on campus say them.
const floorInfo = {
  AA: { building: "old", prefix: "AA", code: "AA", level: "Ground" },
  AB: { building: "old", prefix: "AB", code: "AB", level: "2nd floor" },
  AC: { building: "old", prefix: "AC", code: "AC", level: "3rd floor" },
  BA: { building: "new", prefix: "BA", code: "BA", level: "Ground" },
  BB: { building: "new", prefix: "BB", code: "BB", level: "2nd floor" },
  BC: { building: "new", prefix: "BC", code: "BC", level: "3rd floor" },
  BD: { building: "new", prefix: "BD", code: "BD", level: "4th floor" },
  CAB1: { building: "admin", prefix: "CAB", code: "CAB 1", level: "Ground" },
  CAB2: { building: "admin", prefix: "CAB", code: "CAB 2", level: "2nd floor" },
  CAB3: { building: "admin", prefix: "CAB", code: "CAB 3", level: "3rd floor" },
} satisfies Record<CampusFloorId, FloorInfo>;

const floor = (id: CampusFloorId): CampusFloor => ({ id, ...floorInfo[id], ...floorPlans[id] });

/** Lowest floor first in each building. */
export const floors: Record<CampusFloorId, CampusFloor> = {
  AA: floor("AA"), AB: floor("AB"), AC: floor("AC"),
  BA: floor("BA"), BB: floor("BB"), BC: floor("BC"), BD: floor("BD"),
  CAB1: floor("CAB1"), CAB2: floor("CAB2"), CAB3: floor("CAB3"),
};

// Each stop is a corridor node. The bridge joins old acad's ground floor to new acad's 3rd floor.
export const links: CampusLink[] = [
  { kind: "stairs", stops: { BA: 14, BB: 66, BC: 15, BD: 17 } },
  { kind: "stairs", stops: { BA: 20, BB: 42, BC: 27, BD: 22 } },
  { kind: "stairs", stops: { BB: 47, BC: 0, BD: 4 } },
  { kind: "stairs", stops: { AA: 37, AB: 33, AC: 29 } },
  { kind: "stairs", stops: { AA: 33, AB: 10, AC: 0 } },
  { kind: "stairs", stops: { CAB1: 16, CAB2: 18, CAB3: 13 } },
  { kind: "stairs", stops: { CAB1: 5, CAB2: 4, CAB3: 4 } },
  { kind: "lift", stops: { AA: 36, AB: 32, AC: 28 } },
  { kind: "lift", stops: { CAB1: 9, CAB2: 9, CAB3: 8 } },
  { kind: "lift", stops: { CAB1: 10, CAB2: 10, CAB3: 9 } },
  { kind: "bridge", stops: { AA: 38, BC: 28 } },
  { kind: "outside", stops: { AA: 38, CAB1: 17 } },
  { kind: "outside", stops: { BC: 28, CAB1: 17 } },
];

/** Room codes printed differently in the timetable or directory than on the map. */
export const roomAliases: Readonly<Partial<Record<string, string>>> = {
  "AC 302": "BC 302", // Semester 4 batch 1 meets in new acad.
  "AB 103": "AB 203",
  "AA 301": "AC 301",
};

/** Cabins the map shows by name because the directory lists no number, or a shared one. */
export const namedCabins: Readonly<Partial<Record<string, string>>> = {
  "dr-shajulin-benedict": "ac_shajulin",
  "dr-lavanya-settipalli": "ab_lavanya",
};

export const NEARBE_URL = "https://www.nearbe.tech/campus-map";
