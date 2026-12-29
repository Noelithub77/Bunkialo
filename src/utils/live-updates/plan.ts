import type { LiveCard, LivePicture, TimelineEvent, TimetableSlot } from "@/types";
import type { DayMenu, Meal, MealType } from "@/data/mess";
import { clockText, minuteOf } from "@/utils/clock";
import { roomName } from "@/utils/room-name";
import { dishPhoto, mealHighlights } from "@/utils/dishes";
import { campusDate, campusMidnight, campusMinute, campusWeekday, DAY, MINUTE } from "@/utils/campus-day";
import { classChecks } from "./class-checks";
import { dayPicture, menuPicture } from "./pictures";

const PLAN_DAYS = 10;
const LEAD_MINUTES = 15;
const DEADLINE_MINUTES = 30;
const SHORTEST_MEAL_MINUTES = 20;
const MORNING_MINUTES = 75;
const DEADLINE_COLOR = "#FF7A6B";
const MARKED_COLOR = "#36D988";
const BUNK_COLOR = "#FFC562";
const NO_BUNKS_COLOR = "#FF7A6B";
const FREE_COLOR = "#6B6B75";
const SHORTEST_GAP_MINUTES = 15;

const clockAt = (time: number) => clockText(campusMinute(time));

export interface LivePlanInput {
  now: number;
  slots: TimetableSlot[];
  meals: DayMenu[];
  mealColors: Record<MealType, string>;
  /** Assignments the LMS still lists as due. It drops them once they are submitted. */
  due: TimelineEvent[];
  classDay: (date: string) => boolean;
  name: (slot: TimetableSlot) => string;
  color: (slot: TimetableSlot) => string;
  /** A saved photo of the professor, when the phone has one. */
  photo: (slot: TimetableSlot) => string | undefined;
  /** Bunks left out of those the term allows, when the course is set up. */
  bunks: (slot: TimetableSlot) => { left: number; allowed: number } | undefined;
  /** Attendance after being marked present in this class today, or nothing before that. */
  marked: (slot: TimetableSlot, date: string) => number | undefined;
  deadlineLink: (event: TimelineEvent) => string;
  /** This phone's delay for the checks around classes. */
  checkDelay: number;
  /** The way to a room away from the usual classroom, or null when there is nothing to show. */
  walk: (slot: TimetableSlot, previous: TimetableSlot | null) => { text: string; detail: string; picture: LivePicture } | null;
}

/** Meals that fit a gap between two classes. They never show before the first class or after the last. */
function mealsBetween(free: number, start: number, day: number, menus: DayMenu[]): { meal: Meal; opens: number; closes: number }[] {
  return (menus.find((menu) => menu.day === day)?.meals ?? [])
    .map((meal) => ({
      meal, opens: Math.max(free, minuteOf(meal.startTime)), closes: Math.min(start - LEAD_MINUTES, minuteOf(meal.endTime)),
    }))
    .filter(({ opens, closes }) => closes - opens >= SHORTEST_MEAL_MINUTES);
}

/** The day from its first class to its last, with longer gaps in grey. */
function dayLine(slots: TimetableSlot[], color: LivePlanInput["color"], at: (minute: number) => number): LiveCard["day"] {
  const parts: { minutes: number; color: string }[] = [];
  const start = minuteOf(slots[0].startTime);
  let reached = start;
  for (const slot of slots) {
    const opens = minuteOf(slot.startTime);
    const closes = minuteOf(slot.endTime);
    if (closes <= reached) continue;
    const gap = opens - reached;
    if (gap >= SHORTEST_GAP_MINUTES) parts.push({ minutes: gap, color: FREE_COLOR });
    // The few minutes between two classes belong to the next one.
    parts.push({ minutes: closes - (gap >= SHORTEST_GAP_MINUTES ? opens : reached), color: color(slot) });
    reached = closes;
  }
  return { start: at(start), parts };
}

function bunkRing(bunks: ReturnType<LivePlanInput["bunks"]>): LiveCard["ring"] {
  if (!bunks || bunks.allowed <= 0) return undefined;
  const left = Math.max(0, bunks.left);
  return { text: String(left), share: Math.min(1, left / bunks.allowed), color: left ? BUNK_COLOR : NO_BUNKS_COLOR };
}

function dayCards(midnight: number, input: LivePlanInput): LiveCard[] {
  const date = campusDate(midnight);
  if (!input.classDay(date)) return [];
  const day = campusWeekday(midnight);
  const at = (minute: number) => midnight + minute * MINUTE;
  const slots = input.slots
    .filter((slot) => slot.dayOfWeek === day && minuteOf(slot.endTime) > minuteOf(slot.startTime))
    .sort((a, b) => minuteOf(a.startTime) - minuteOf(b.startTime));

  const first = slots[0];
  if (!first) return [];
  const opening = minuteOf(first.startTime);
  const morning: LiveCard = {
    id: `morning:${date}`, kind: "morning", color: input.color(first), link: "timetable",
    title: slots.length === 1 ? "1 class today" : `${slots.length} classes today`,
    text: `First one at ${clockText(opening)}`, before: "", during: "",
    from: at(opening - MORNING_MINUTES), start: at(opening - MORNING_MINUTES), end: at(opening - LEAD_MINUTES),
    picture: dayPicture(slots.map((slot) => ({
      time: clockText(minuteOf(slot.startTime)), name: input.name(slot), room: roomName(slot.room), color: input.color(slot),
    }))),
  };

  const line = dayLine(slots, input.color, at);

  return [morning, ...slots.flatMap((slot, index) => {
    const previous = slots[index - 1] ?? null;
    const start = minuteOf(slot.startTime);
    const end = minuteOf(slot.endTime);
    const title = input.name(slot);
    const color = input.color(slot);
    const walk = input.walk(slot, previous);
    const shared = { title, color, before: `Starts ${clockText(start)}`, during: `Ends ${clockText(end)}` };
    const percent = input.marked(slot, date);
    const meals = previous ? mealsBetween(minuteOf(previous.endTime), start, day, input.meals) : [];
    const cards: LiveCard[] = [{
      // Between classes with a meal, the next class counts down from the start of the break.
      ...shared, id: `class:${date}:${slot.id}`, kind: "class", text: roomName(slot.room),
      from: at(meals[0]?.opens ?? start - (walk ? 0 : LEAD_MINUTES)), start: at(start), end: at(end), link: "timetable",
      photo: input.photo(slot), ring: bunkRing(input.bunks(slot)), day: line,
      ...(percent !== undefined && {
        color: MARKED_COLOR, during: "Marked present", text: `Now at ${percent}%`, marked: true, day: undefined,
        ring: { text: `${percent}%`, share: percent / 100, color: MARKED_COLOR },
      }),
    }];
    if (walk) {
      cards.push({
        ...shared, id: `walk:${date}:${slot.id}`, kind: "walk", text: walk.text, detail: walk.detail, picture: walk.picture,
        from: at(start - LEAD_MINUTES), start: at(start), end: at(start),
        link: `campus-map?room=${encodeURIComponent(slot.room ?? "")}`, action: "Open map",
      });
    }
    for (const { meal, opens, closes } of meals) {
      const { dish, sides } = mealHighlights(meal);
      const photo = dishPhoto(dish);
      cards.push({
        id: `meal:${date}:${meal.type}`, kind: "meal", title: `${meal.name} menu`, text: [dish, ...sides].join(", "),
        from: at(opens), start: at(opens), end: at(closes), color: input.mealColors[meal.type],
        before: "", during: `Until ${clockText(minuteOf(meal.endTime))}`, link: "mess",
        // The picture names the dishes, so the line above it stays empty.
        ...(photo && { picture: menuPicture(dish, sides, photo), detail: "" }),
      });
    }
    return cards;
  })];
}

function deadlineCards({ due, now, deadlineLink }: LivePlanInput): LiveCard[] {
  return due.flatMap((event): LiveCard[] => {
    const end = event.timesort * 1000;
    if (event.modulename !== "assign" || end <= now || end > now + PLAN_DAYS * DAY) return [];
    const from = end - DEADLINE_MINUTES * MINUTE;
    return [{
      id: `deadline:${event.id}:${event.timesort}`, kind: "deadline",
      title: event.activityname, text: "Not submitted yet",
      from, start: from, end, before: "", during: `Due ${clockAt(end)}`,
      color: DEADLINE_COLOR, link: deadlineLink(event), action: "Open",
      checks: [from - 12 * MINUTE, end - 15 * MINUTE],
    }];
  });
}

/** Every card for the next days, so the phone can show them without starting the app. */
export function buildLivePlan(input: LivePlanInput): LiveCard[] {
  const today = campusMidnight(input.now);
  const cards = [
    ...Array.from({ length: PLAN_DAYS }, (_, index) => dayCards(today + index * DAY, input)).flat(),
    ...deadlineCards(input),
  ].filter((card) => card.end > input.now).sort((a, b) => a.from - b.from);

  // The phone drops a card with its checks once it ends, so the class checks go on the one that ends last.
  const checks = classChecks({ ...input, delay: input.checkDelay }, input.now, PLAN_DAYS).filter((time) => time > input.now);
  const last = cards.reduce<LiveCard | null>((found, card) => (found && found.end >= card.end ? found : card), null);
  return checks.length ? cards.map((card) => (card === last ? { ...card, checks: [...(card.checks ?? []), ...checks] } : card)) : cards;
}
