import { expect, test } from "vitest";
import { floors } from "@/data/campus-map";
import { classPlace, campusRooms, facultyPlaces, placesFromText } from "@/utils/campus-map/places";
import { findRoute, stackFloors } from "@/utils/campus-map/route";
import { schedules } from "@/data/timetable";
import type { TimetableSlot } from "@/types";

const rooms = (code: string) => placesFromText(code).flatMap((place) => place.roomIds);
const route = (from: string, to: string) => findRoute(rooms(from), rooms(to));

test("old acad reaches new acad only across the bridge from the ground floor to the 3rd floor", () => {
  const walk = route("BD-402", "AA 116");
  expect(walk?.legs.map((leg) => leg.floor)).toEqual(["BD", "BC", "AA"]);
  expect(walk?.links).toEqual(["stairs", "bridge"]);
});

test("climbing two floors on one staircase is a single step", () => {
  const walk = route("AA 116", "AC 314");
  expect(walk?.legs.map((leg) => leg.floor)).toEqual(["AA", "AC"]);
  expect(walk?.links).toHaveLength(1);
});

test("every room can be reached from every other building", () => {
  const starts = [rooms("AA 116"), rooms("BD 402"), rooms("CAB 102")];
  const stranded = [...campusRooms.values()].filter((room) =>
    starts.some((start) => !start.includes(room.id) && !findRoute(start, [room.id])),
  );
  expect(stranded.map((room) => room.id)).toEqual([]);
});

test("a route to the room you are already in is empty", () => {
  expect(route("BC 304", "BC 304")).toBeNull();
});

test("a higher floor is drawn above a lower one in its building, whichever way you walk", () => {
  for (const [from, to] of [["AB 211", "BD 408"], ["BD 408", "AB 211"]]) {
    const walk = route(from, to);
    expect(walk && stackFloors(walk)).toEqual(["BD", "BC", "AB", "AA"]);
  }
});

test("the timetable's AC 302 is the new acad hall and keeps all of its doors", () => {
  const [hall] = placesFromText("AC-302");
  expect(hall.tag).toBe("BC 302");
  expect(new Set(hall.roomIds.map((id) => campusRooms.get(id)?.floor))).toEqual(new Set(["BC"]));
  expect(hall.roomIds).toHaveLength(3);
});

test("a shared cabin letter falls back to its numbered room", () => {
  expect(placesFromText("AB 209 E")).toMatchObject([{ tag: "AB 209 E", roomIds: ["ab_209"] }]);
  expect(placesFromText("AC 306")[0].roomIds).toEqual(["ac_306"]);
});

test("a professor with two cabins offers both", () => {
  const places = placesFromText("AB 212 / AA 118");
  expect(places.map((place) => place.tag)).toEqual(["AB 212", "AA 118"]);
});

test("every published classroom with a floor code is on the map", () => {
  const codes = Object.values(schedules).flatMap((pages) =>
    Object.values(pages).flatMap((batches) =>
      Object.values(batches).flatMap(({ classes, choices }) =>
        [...classes, ...choices.flatMap((group) => group.options.flatMap((option) => option.classes))]
          .map((entry) => entry[6]),
      ),
    ),
  );
  expect([...new Set(codes)].filter((code) => !code.startsWith("LAB-") && !placesFromText(code).length)).toEqual([]);
});

const slot = (dayOfWeek: 1 | 2, startTime: string, endTime: string, room: string): TimetableSlot => ({
  id: `${dayOfWeek}${startTime}`, courseId: "c", courseName: "c", dayOfWeek, startTime, endTime, room, sessionType: "regular",
});
const week = [
  slot(1, "09:00", "09:55", "BD-401"), slot(1, "11:00", "11:55", "AA-111"), slot(2, "09:00", "09:55", "BD-401"),
];

test("the start is the class in progress, then today's last one, then the next one, then the usual room", () => {
  const at = (time: string, day = 21) => classPlace(week, undefined, new Date(`2026-12-${day}T${time}:00`));
  expect(at("08:50")).toMatchObject({ moment: "Next class", place: { tag: "BD 401" } });
  expect(at("09:30")).toMatchObject({ moment: "Your class", place: { tag: "BD 401" } });
  expect(at("09:55")).toMatchObject({ moment: "Your class", place: { tag: "BD 401" } });
  expect(at("18:00")).toMatchObject({ moment: "Your class", place: { tag: "AA 111" } });
  expect(at("18:00", 23)).toMatchObject({ moment: "Your classroom", place: { tag: "BD 401" } });
});

test("the way to a class starts at the last one, before and after it begins", () => {
  for (const time of ["10:59", "11:01"]) {
    expect(classPlace(week, "AA 111", new Date(`2026-12-21T${time}:00`))).toMatchObject({ place: { tag: "BD 401" } });
  }
});

test("attendance-only timetables have no rooms, so nothing is prefilled", () => {
  expect(classPlace([{ ...week[0], room: undefined }], undefined, new Date("2026-12-21T09:30:00"))).toBeNull();
});

test("corridor nodes and paths stay inside their floor's lists", () => {
  const broken = Object.values(floors).filter((floor) =>
    floor.rooms.some((room) => !floor.nodes[room[8]]) || floor.paths.some((path) => path.some((node) => !floor.nodes[node])),
  );
  expect(broken.map((floor) => floor.id)).toEqual([]);
});

test("a cabin without a printed number is still found by name", () => {
  const places = facultyPlaces({
    id: "dr-shajulin-benedict", name: "Dr. Shajulin Benedict", designation: "", additionalRole: null, qualification: null,
    imageUrl: null, areas: [], contact: { phone: null, email: null, room: null }, page: { text: null, link: null },
  });
  expect(places[0].roomIds).toEqual(["ac_shajulin"]);
});

test("a walk along one floor never goes down and back up", () => {
  expect(route("AB 211", "BC 304")?.legs.map((leg) => leg.floor)).toEqual(["AB", "AA", "BC"]);
});
