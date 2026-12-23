import { floors, namedCabins, roomAliases } from "@/data/campus-map";
import { faculties } from "@/data/faculty";
import { facultyProfileIds } from "@/data/timetable";
import { getCurrentAndNextClass } from "@/stores/timetable-store-helpers";
import type { CampusPlace, CampusRoom, CampusRoomKind, Faculty, TimetableSlot } from "@/types";
import { minuteOf } from "@/utils/clock";

export const campusRooms = new Map<string, CampusRoom>(
  Object.values(floors).flatMap((floor) =>
    floor.rooms.map(([id, number, name, kind, x, y, width, height, node]) => [
      id, { id, floor: floor.id, number, name, kind, x, y, width, height, node },
    ] as const),
  ),
);

const roomTag = (room: CampusRoom) => {
  const { prefix, code } = floors[room.floor];
  return room.number ? `${prefix} ${room.number}` : code;
};

/** Reads one printed code, such as "AC-306", "BD418" or "AB 209 E". */
function placeFromCode(code: string): CampusPlace | null {
  const match = /^\s*(A[ABC]|B[ABCD]|CAB)\s*-?\s*(\d{3})\s*-?\s*([A-Z])?\s*$/i.exec(code);
  if (!match) return null;
  const printed = `${match[1].toUpperCase()} ${match[2]}`;
  const alias = roomAliases[printed];
  const [prefix, digits] = (alias ?? printed).split(" ");
  const letter = alias ? "" : match[3]?.toUpperCase() ?? "";
  const onFloor = [...campusRooms.values()].filter(
    (room) => floors[room.floor].prefix === prefix && room.number.startsWith(digits),
  );
  const exact = onFloor.filter((room) => room.number === digits + letter);
  const whole = onFloor.filter((room) => room.number === digits);
  // A hall drawn as separate doors, like 304F and 304B, keeps every door.
  const rooms = exact.length ? exact : whole.length ? whole : onFloor;
  if (!rooms.length) return null;
  const tag = `${prefix} ${digits}${letter ? ` ${letter}` : ""}`;
  return { id: tag, title: tag, tag, roomIds: rooms.map((room) => room.id) };
}

/** Reads a printed room field, which can list two rooms as "AA 113/AB 216". */
export const placesFromText = (text: string): CampusPlace[] =>
  text.split("/").flatMap((code) => placeFromCode(code) ?? []);

export function placeFromRoom(id: string): CampusPlace | null {
  const room = campusRooms.get(id);
  if (!room) return null;
  const tag = roomTag(room);
  return { id, title: room.name || tag, tag, roomIds: [id] };
}

/** Every cabin on the map for one professor, titled with their name. */
export function facultyPlaces(faculty: Faculty): CampusPlace[] {
  const named = namedCabins[faculty.id];
  const cabin = named ? placeFromRoom(named) : null;
  const places = cabin
    ? [{ ...cabin, tag: faculty.contact.room?.trim() || cabin.tag }]
    : placesFromText(faculty.contact.room ?? "");
  return places.map((place) => ({ ...place, id: `${faculty.id}:${place.id}`, title: faculty.name }));
}

let peopleByRoom: Map<string, Faculty[]> | null = null;

export function peopleInRoom(roomId: string): Faculty[] {
  if (!peopleByRoom) {
    peopleByRoom = new Map();
    for (const faculty of faculties) {
      const roomIds = new Set(facultyPlaces(faculty).flatMap((place) => place.roomIds));
      for (const id of roomIds) peopleByRoom.set(id, [...(peopleByRoom.get(id) ?? []), faculty]);
    }
  }
  return peopleByRoom.get(roomId) ?? [];
}

export interface CampusSearchEntry {
  id: string;
  title: string;
  places: CampusPlace[];
  kind: CampusRoomKind;
}

const SEARCHABLE: ReadonlySet<CampusRoomKind> = new Set(["class", "lab", "office", "food", "washroom", "open", "pond"]);

let entries: { professors: CampusSearchEntry[]; rooms: CampusSearchEntry[] } | null = null;

/** Professors and rooms for the picker, built the first time it opens. */
export function searchEntries() {
  if (entries) return entries;
  const professors = faculties.flatMap((faculty): CampusSearchEntry[] => {
    const places = facultyPlaces(faculty);
    return places.length ? [{ id: faculty.id, title: faculty.name, places, kind: "cabin" }] : [];
  });
  const rooms = new Map<string, CampusSearchEntry>();
  for (const room of campusRooms.values()) {
    if (!SEARCHABLE.has(room.kind) || !(room.name || room.number)) continue;
    const base = room.kind === "class" && !room.name ? placeFromCode(roomTag(room)) : placeFromRoom(room.id);
    if (!base) continue;
    const title = room.kind === "washroom" ? "Washroom" : base.title;
    // Doors of one hall share the entry titled with the hall's number.
    const hall = room.kind === "class" && !room.name && /[A-Z]$/.test(room.number)
      ? placeFromCode(base.tag.replace(/\s[A-Z]$/, ""))
      : null;
    const place = hall && hall.roomIds.length > 1 ? hall : { ...base, title };
    rooms.set(place.id, { id: place.id, title: place.title, places: [place], kind: room.kind });
  }
  entries = { professors, rooms: [...rooms.values()] };
  return entries;
}

export type ClassMoment = "Your class" | "Next class" | "Your classroom";

/**
 * Where the student most likely is: in class, still at today's last one, heading to the next, or their usual room.
 * The destination is skipped, because a walk cannot start where it ends.
 */
export function classPlace(
  slots: TimetableSlot[],
  destinationId?: string,
  now = new Date(),
): { place: CampusPlace; moment: ClassMoment } | null {
  const place = (slot?: TimetableSlot | null) => {
    const found = placesFromText(slot?.room ?? "")[0];
    return found?.id === destinationId ? undefined : found;
  };
  const { currentClass, nextClass } = getCurrentAndNextClass(slots, now);
  const current = place(currentClass);
  if (current) return { place: current, moment: "Your class" };

  const minute = now.getHours() * 60 + now.getMinutes();
  const last = place(slots
    .filter((slot) => slot.dayOfWeek === now.getDay() && minuteOf(slot.endTime) <= minute && place(slot))
    .sort((a, b) => minuteOf(b.endTime) - minuteOf(a.endTime))[0]);
  if (last) return { place: last, moment: "Your class" };
  const next = nextClass?.dayOfWeek === now.getDay() ? place(nextClass) : undefined;
  if (next) return { place: next, moment: "Next class" };

  const visits = new Map<string, { place: CampusPlace; count: number }>();
  for (const slot of slots) {
    const usual = place(slot);
    if (usual) visits.set(usual.id, { place: usual, count: (visits.get(usual.id)?.count ?? 0) + 1 });
  }
  const [usual] = [...visits.values()].sort((a, b) => b.count - a.count);
  return usual ? { place: usual.place, moment: "Your classroom" } : null;
}

/** Directory ids of the professors teaching the student's classes. */
export const teacherIds = (slots: TimetableSlot[]): Set<string> =>
  new Set(slots.flatMap((slot) =>
    (slot.faculty ?? "").split(" & ").flatMap((name) => facultyProfileIds[name] ?? []),
  ));
