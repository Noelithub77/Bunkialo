import { expect, test, vi } from "vitest";
import type { AcademicEvent, TimelineEvent, TimetableSlot } from "@/types";
import { ACADEMIC_EVENTS, ACADEMIC_TERMS } from "@/data/acad-cal";
import { MEAL_COLORS, MESS_MENU } from "@/data/mess";
import { isClassDay } from "@/utils/class-days";
import { buildLivePlan, type LivePlanInput } from "@/utils/live-updates/plan";

vi.mock("@/constants/theme", () => ({ Colors: { dark: {}, light: {} } }));

const { createWalks } = await import("@/utils/live-updates/walks");

const at = (time: string) => Date.parse(`2026-12-22T${time}:00+05:30`);

// Tuesday 22 December 2026
const slot = (id: string, startTime: string, endTime: string, room: string): TimetableSlot => ({
  id, courseId: id, courseName: id, dayOfWeek: 2, startTime, endTime, room, sessionType: "regular",
});
const assignment = (timesort: number, modulename = "assign"): TimelineEvent => ({
  id: 7, name: "Assignment 3 is due", activityname: "Assignment 3", activitystr: "", modulename, instance: 1,
  eventtype: "due", timestart: timesort, timesort, overdue: false, url: "", purpose: "",
  course: { id: 1, fullname: "", shortname: "", viewurl: "" }, action: { name: "", url: "", actionable: true },
});
const plan = (input: Partial<LivePlanInput>) => buildLivePlan({
  now: at("08:00"), slots: [], meals: MESS_MENU, mealColors: MEAL_COLORS, due: [], classDay: (date) => date === "2026-12-22",
  name: ({ courseName }) => courseName, color: () => "#123456", photo: () => undefined, bunks: () => undefined, marked: () => undefined, deadlineLink: () => "", walk: () => null, checkDelay: 0, ...input,
});

test("a meal shows only in a gap between classes and leaves time for the next one", () => {
  const cards = plan({ slots: [slot("a", "11:00", "12:20", "AB-211"), slot("b", "14:30", "15:25", "AB-211")] });
  expect(cards.map(({ id }) => id)).toEqual([
    "morning:2026-12-22", "class:2026-12-22:a", "class:2026-12-22:b", "meal:2026-12-22:lunch",
  ]);
  expect(cards[3]).toMatchObject({ from: at("12:20"), end: at("14:15"), during: "Until 2:30 pm" });
  // The next class counts down through the break, so the status bar keeps its timer beside the menu.
  expect(cards[2]).toMatchObject({ from: at("12:20"), start: at("14:30") });
  expect(plan({ slots: [slot("a", "11:00", "11:55", "AB-211")] }).map(({ kind }) => kind)).toEqual(["morning", "class"]);
});

test("class days match the 64 teaching days the college calendar numbers", () => {
  const days = Array.from({ length: 200 }, (_, index) => new Date(Date.UTC(2026, 11, 1 + index)))
    .filter((day) => day.getUTCDay() % 6 !== 0)
    .map((day) => day.toISOString().slice(0, 10))
    .filter((date) => isClassDay(date, ACADEMIC_TERMS, ACADEMIC_EVENTS));
  expect(days).toHaveLength(64);
  // Numbered 23, 45 and 53 in the published calendar, around the festivals and Ramzan.
  expect([days[22], days[44], days[52]]).toEqual(["2027-01-22", "2027-02-25", "2027-03-11"]);
});

test("a holiday the student adds stops that day's cards", () => {
  const off: AcademicEvent = { id: "x", title: "Hartal", category: "holiday", date: "2027-01-06", termId: "even-2026-27" };
  expect(isClassDay("2027-01-06", ACADEMIC_TERMS, [...ACADEMIC_EVENTS, off])).toBe(false);
});

test("only assignments get a countdown, and only before they are due", () => {
  const due = at("23:00");
  expect(plan({ due: [assignment(due / 1000)] })).toMatchObject([{ kind: "deadline", from: at("22:30"), end: due, during: "Due 11 pm" }]);
  expect(plan({ due: [assignment(due / 1000, "quiz"), assignment(at("07:59") / 1000)] })).toEqual([]);
});

test("the way is drawn only to a room away from the usual classroom", () => {
  const home = [slot("a", "09:00", "09:55", "AB-211"), slot("b", "10:00", "10:55", "AB-211")];
  const away = slot("c", "11:00", "11:55", "BC-304");
  const same = slot("d", "12:00", "12:55", "BC-304");
  const back = slot("e", "14:30", "15:25", "AB-211");
  const walk = createWalks([...home, away, same, back]);
  expect(walk(home[1], home[0])).toBeNull();
  expect(walk(back, same)).toBeNull();
  expect(walk(same, away)).toBeNull();
  expect(walk(away, home[1])).toMatchObject({
    text: "BC 304 · New acad, 3rd floor", detail: "Lift down, then the bridge to new acad",
  });
});

test("the day line is as long as the day, keeps long breaks and absorbs the walk between classes", () => {
  const slots = [
    slot("a", "09:00", "09:55", "AB-211"), slot("b", "10:00", "10:55", "AB-211"),
    slot("overlap", "10:00", "10:30", "AB-211"), slot("c", "14:30", "15:25", "AB-211"),
  ];
  const card = plan({ slots, color: ({ id }) => `#${id}` }).find(({ id }) => id.endsWith(":c"));
  expect(card?.day?.start).toBe(at("09:00"));
  expect(card?.day?.parts.map(({ minutes }) => minutes)).toEqual([55, 60, 215, 55]);
});

test("a marked class drops the day line and rings the new percentage", () => {
  const slots = [slot("a", "11:00", "11:55", "AB-211"), slot("b", "12:00", "12:55", "AB-211")];
  const [, first, second] = plan({
    slots, bunks: () => ({ left: -1, allowed: 7 }), marked: ({ id }) => (id === "a" ? 84 : undefined),
  });
  expect(first).toMatchObject({ marked: true, text: "Now at 84%", ring: { text: "84%", share: 0.84 }, day: undefined });
  // Bunks can run past the allowance. The ring stops at none left.
  expect(second.ring).toMatchObject({ text: "0", share: 0 });
});

test("the college is asked at each start and end and every half hour between, once when classes touch", () => {
  const slots = [slot("a", "09:00", "09:55", "AB-211"), slot("b", "10:00", "11:30", "AB-211")];
  const times = plan({ slots, checkDelay: 60_000 }).flatMap(({ checks }) => checks ?? []);
  expect(times).toEqual(["09:01", "09:31", "10:01", "10:31", "11:01", "11:31"].map(at));
});

test("the check after a class sits on a card that is still there then", () => {
  const classDay = (date: string) => date === "2026-12-22" || date === "2026-12-29";
  const cards = plan({ slots: [slot("a", "09:00", "09:55", "AB-211")], classDay });
  const holder = cards.find(({ checks }) => checks?.includes(at("09:55")));
  expect(holder?.end).toBeGreaterThan(at("09:55"));
});
