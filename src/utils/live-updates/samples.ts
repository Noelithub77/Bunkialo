import { MEAL_COLORS, MESS_MENU } from "@/data/mess";
import type { LiveCard, LiveCardKind, TimelineEvent, TimetableSlot } from "@/types";
import { buildLivePlan } from "./plan";
import { createWalks } from "./walks";

export type LiveSample = "class" | "marked" | "lunch" | "walk" | "morning" | "countdown";

// A made-up Tuesday, so the cards come from the same plan as real ones.
const DAY = "2026-12-22";
const at = (time: string) => Date.parse(`${DAY}T${time}:00+05:30`);

const slot = (courseName: string, startTime: string, endTime: string, room: string): TimetableSlot => ({
  id: courseName, courseId: courseName, courseName, dayOfWeek: 2, startTime, endTime, room, sessionType: "regular",
});
const SLOTS = [
  slot("Computer Networks", "09:00", "09:55", "AB-211"),
  slot("Operating Systems", "10:00", "10:55", "AB-211"),
  slot("Machine Learning", "11:00", "11:55", "BC-304"),
  slot("Linear Algebra", "14:30", "15:25", "AB-211"),
];
const COLORS = new Map(SLOTS.map(({ id }, index) => [id, ["#8DB8EE", "#AE9CF0", "#F2A65A", "#5CC8B0"][index]]));

/** The moment of that day to show, a few minutes before its card would end. */
const MOMENTS: Record<LiveSample, { time: string; kinds: LiveCardKind[] }> = {
  class: { time: "10:50", kinds: ["class"] },
  marked: { time: "10:50", kinds: ["class"] },
  lunch: { time: "14:10", kinds: ["class", "meal"] },
  walk: { time: "10:56", kinds: ["walk"] },
  morning: { time: "08:40", kinds: ["morning"] },
  countdown: { time: "22:55", kinds: ["deadline"] },
};

const ASSIGNMENT: TimelineEvent = {
  id: 1, name: "Assignment 3 is due", activityname: "Assignment 3", activitystr: "", modulename: "assign", instance: 1,
  eventtype: "due", timestart: at("23:00") / 1000, timesort: at("23:00") / 1000, overdue: false, url: "", purpose: "",
  course: { id: 1, fullname: "", shortname: "", viewurl: "" }, action: { name: "", url: "", actionable: true },
};

/** Live cards for one situation, moved to now. They end by themselves within minutes. */
export function sampleCards(sample: LiveSample, now: number): LiveCard[] {
  const { time, kinds } = MOMENTS[sample];
  const moment = at(time);
  const shift = now - moment;
  return buildLivePlan({
    now: moment,
    slots: SLOTS,
    meals: MESS_MENU,
    mealColors: MEAL_COLORS,
    due: [ASSIGNMENT],
    classDay: (date) => date === DAY,
    name: ({ courseName }) => courseName,
    color: ({ id }) => COLORS.get(id) ?? "#8DB8EE",
    photo: () => undefined,
    bunks: () => ({ left: 4, allowed: 7 }),
    marked: () => (sample === "marked" ? 84 : undefined),
    deadlineLink: () => "",
    walk: createWalks(SLOTS),
    checkDelay: 0,
  }).filter((card) => kinds.includes(card.kind) && card.from <= moment).map(({ checks: _checks, ...card }) => ({
    ...card,
    // A swiped card stays away by its id, so every test needs a new one.
    id: `sample:${now}:${card.id}`,
    from: card.from + shift,
    start: card.start + shift,
    end: (card.start > moment ? card.start : card.end) + shift,
    ...(card.day && { day: { ...card.day, start: card.day.start + shift } }),
  }));
}
