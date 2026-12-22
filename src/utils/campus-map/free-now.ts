import { facultyProfileIds, schedules } from "@/data/timetable";
import { floors } from "@/data/campus-map";
import type { CampusPlace, PublishedClass } from "@/types";
import { minuteOf } from "@/utils/clock";
import { campusRooms, placesFromText } from "./places";

const WORTH_A_WALK_MINUTES = 20;

interface Period {
  day: number;
  start: number;
  end: number;
  code: PublishedClass[4];
  faculty: string[];
  room: string;
}

let periods: Period[] | null = null;

/** Every class in every published timetable. Shared sections appear in several, so each is kept once. */
function allPeriods(): Period[] {
  if (periods) return periods;
  const seen = new Map<string, Period>();
  for (const programmes of Object.values(schedules)) {
    for (const schedule of Object.values(programmes).flatMap((batches) => Object.values(batches))) {
      const classes = [...schedule.classes, ...schedule.choices.flatMap(({ options }) => options.flatMap((option) => option.classes))];
      for (const [day, start, end, , code, faculty, room] of classes) {
        seen.set(`${day}:${start}:${code}:${faculty}:${room}`, {
          day, start: minuteOf(start), end: minuteOf(end), code, faculty: faculty.split(" & "), room,
        });
      }
    }
  }
  periods = [...seen.values()];
  return periods;
}

export interface FreeRoom {
  place: CampusPlace;
  /** When its next class starts, or null when it has none left today. */
  until: number | null;
}

/** Timetabled classrooms with no class for a while, nearest first and starting with the one you are in. */
function emptyRooms(day: number, minute: number, from: CampusPlace | null): FreeRoom[] {
  const today = allPeriods().filter((period) => period.day === day);
  if (!today.some(({ start }) => start <= minute) || !today.some(({ end }) => end > minute)) return [];
  const rooms = new Map<string, CampusPlace>();
  for (const { room } of allPeriods()) for (const place of placesFromText(room)) rooms.set(place.id, place);
  const next = new Map<string, number>();
  for (const { room, start, end } of today) {
    if (end <= minute) continue;
    for (const { id } of placesFromText(room)) next.set(id, Math.min(next.get(id) ?? Infinity, start));
  }

  const near = campusRooms.get(from?.roomIds[0] ?? "")?.floor;
  const distance = ({ roomIds }: CampusPlace) => {
    const floor = campusRooms.get(roomIds[0])?.floor;
    if (!near || !floor || floor === near) return 0;
    return floors[floor].building === floors[near].building ? 1 : 2;
  };
  return [...rooms.values()]
    .map((place) => ({ place, until: next.get(place.id) ?? null }))
    .filter(({ until }) => (until ?? Infinity) - minute >= WORTH_A_WALK_MINUTES)
    .sort((a, b) => Number(b.place.id === from?.id) - Number(a.place.id === from?.id) ||
      distance(a.place) - distance(b.place) || (b.until ?? Infinity) - (a.until ?? Infinity) ||
      a.place.tag.localeCompare(b.place.tag));
}

/** Other classrooms that are free now, nearest first. Empty outside class hours. */
export const freeRooms = (day: number, minute: number, from: CampusPlace | null): FreeRoom[] =>
  emptyRooms(day, minute, from).filter(({ place }) => place.id !== from?.id);

/** Where to sit until a time: the last classroom if it stays empty, else the nearest one that does. */
export function roomUntil(day: number, minute: number, until: number, lastRoom: string): CampusPlace | null {
  const rooms = emptyRooms(day, minute, placesFromText(lastRoom)[0] ?? null);
  return rooms.find((room) => (room.until ?? Infinity) >= until)?.place ?? null;
}

export type TeachingPeriod = Pick<Period, "start" | "end" | "code" | "room">;

/** A professor's published classes on a weekday, or null when no timetable lists them. */
export function teachingDay(facultyId: string, day: number): TeachingPeriod[] | null {
  const theirs = allPeriods().filter(({ faculty }) => faculty.some((name) => facultyProfileIds[name] === facultyId));
  if (!theirs.length) return null;
  const today = new Map(theirs.filter((period) => period.day === day).map((period) => [period.start, period]));
  return [...today.values()].sort((a, b) => a.start - b.start);
}
