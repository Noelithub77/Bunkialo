import { expect, test } from "vitest";
import { facultyProfileIds, schedules } from "@/data/timetable";
import { freeRooms, roomUntil, teachingDay } from "@/utils/campus-map/free-now";
import { placesFromText } from "@/utils/campus-map/places";
import { minuteOf } from "@/utils/clock";

const classes = Object.values(schedules).flatMap((programmes) => Object.values(programmes))
  .flatMap((batches) => Object.values(batches)).flatMap((schedule) => schedule.classes);

test("a room with a class on is never listed as free, at any time of the week", () => {
  for (let day = 1; day <= 5; day += 1) {
    for (let minute = 9 * 60; minute < 17 * 60; minute += 15) {
      const free = new Set(freeRooms(day, minute, null).map(({ place }) => place.id));
      const busy = classes.filter(([on, start, end]) => on === day && minuteOf(start) <= minute && minute < minuteOf(end));
      for (const [, , , , , , room] of busy) {
        for (const { id } of placesFromText(room)) expect(free.has(id), `${room} on day ${day} at ${minute}`).toBe(false);
      }
    }
  }
});

test("rooms free for only a few minutes, and nights, are left out", () => {
  for (const { until } of freeRooms(1, 10 * 60, null)) expect((until ?? Infinity) - 600).toBeGreaterThanOrEqual(20);
  expect(freeRooms(1, 23 * 60, null)).toEqual([]);
  expect(freeRooms(0, 10 * 60, null)).toEqual([]);
});

test("the room offered for a free hour stays empty until that hour ends", () => {
  let offered = 0;
  for (let day = 1; day <= 5; day += 1) {
    for (let minute = 10 * 60; minute < 15 * 60; minute += 30) {
      const place = roomUntil(day, minute, minute + 60, "");
      if (!place) continue;
      offered += 1;
      const clash = classes.filter(([on, start, end, , , , room]) => on === day && minuteOf(start) < minute + 60 && minuteOf(end) > minute &&
        placesFromText(room).some(({ id }) => id === place.id));
      expect(clash, `${place.tag} on day ${day} at ${minute}`).toEqual([]);
    }
  }
  expect(offered).toBeGreaterThan(0);
});

test("a professor's day comes back in order, and an unlisted one is unknown rather than free", () => {
  const [, , , , , faculty] = classes[0];
  const id = facultyProfileIds[faculty.split(" & ")[0]];
  const starts = [1, 2, 3, 4, 5].map((day) => teachingDay(id ?? "", day)?.map(({ start }) => start) ?? []);
  expect(starts.flat().length).toBeGreaterThan(0);
  for (const day of starts) expect(day).toEqual([...day].sort((a, b) => a - b));
  expect(teachingDay("nobody", 1)).toBeNull();
});
