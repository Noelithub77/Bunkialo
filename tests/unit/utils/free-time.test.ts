import { expect, test } from "vitest";
import type { DayOfWeek, TimetableSlot } from "@/types";
import { freeGap } from "@/utils/free-gap";
import { androidAppLink, freeTogether, openingDay, readShared, readSharedText, shareLink, type Busy } from "@/utils/free-together";

const slot = (dayOfWeek: DayOfWeek, startTime: string, endTime: string, room = "AC-306"): TimetableSlot => ({
  id: startTime, courseId: "1", courseName: "Networks", sessionType: "regular", dayOfWeek, startTime, endTime, room,
});
// 22 December 2026 is a Tuesday.
const at = (time: string) => new Date(`2026-12-22T${time}:00`);
const day = [slot(2, "09:00", "10:00"), slot(2, "12:00", "13:00"), slot(3, "14:00", "15:00")];

test("a gap runs from the end of a class until 20 minutes before the next", () => {
  expect(freeGap(day, at("09:59"))).toBeNull();
  expect(freeGap(day, at("10:00"))).toMatchObject({ until: 720, lastRoom: "AC-306" });
  expect(freeGap(day, at("11:40"))?.until).toBe(720);
  expect(freeGap(day, at("11:41"))).toBeNull();
});

test("the time before the first class and after the last is not a gap", () => {
  expect(freeGap(day, at("08:00"))).toBeNull();
  expect(freeGap(day, at("13:30"))).toBeNull();
});

test("a link keeps who sent it and their times through a pasted message", () => {
  const mine = { term: "even-2027", name: "anu.and.a.very.long.name24bcs0123@iiitkottayam.ac.in", busy: [[1, 540, 595], [5, 0, 1440]] satisfies Busy[] };
  expect(readSharedText(`Add me: ${shareLink(mine)}\nthanks`)).toEqual(mine);
});

test("broken or tampered links are refused", () => {
  for (const data of ["", "even-2027", "even-2027~~Anu", "even-2027~1f0gj", "even-2027~10f00gj~", "even-2027~10gj0f0~Anu",
    "even-2027~1zzzzzz~Anu", "even-2027~70f00gj~Anu", "../x~10f00gj~Anu", "even-2027~10f00gj~Anu~more"]) {
    expect(readShared(data), data).toBeNull();
  }
  expect(readSharedText("https://bunkialo.allpyq.in/friends?d=%E0%A4%A")).toBeNull();
});

test("common free time skips short breaks, overlaps and other days", () => {
  const me: Busy[] = [[1, 540, 660], [1, 780, 840], [2, 540, 1050]];
  const friend: Busy[] = [[1, 600, 720], [1, 730, 780]];
  // Ten minutes at noon is too short, so only the afternoon is left.
  expect(freeTogether([me, friend], 1)).toEqual([[840, 1050]]);
  expect(freeTogether([me, friend], 2)).toEqual([]);
});

test("an app link keeps a name with separators inside the address", () => {
  const data = "even-2027~10f00gj~A;end#b";
  const [address, intent] = androidAppLink(data, "https://x.in/friends?d=a;b").split("#Intent;");
  expect(new URL(address).searchParams.get("d")).toBe(data);
  expect(intent.split(";")).toHaveLength(4);
});

test("opening after classes shows the next class day", () => {
  expect(openingDay(at("17:29"))).toBe(2);
  expect(openingDay(at("17:30"))).toBe(3);
  expect(openingDay(new Date("2026-12-25T18:00:00"))).toBe(1);
  expect(openingDay(new Date("2026-12-27T18:00:00"))).toBe(1);
});
