import type { AcademicEvent, AcademicEventCategory, AcademicTermInfo, LiveCard, LivePicture, TimelineEvent, TimetableSlot } from "@/types";
import type { DayMenu, Meal, MealType } from "@/data/mess";
import { dishPhoto, mealHighlights } from "./dishes";
import { dayPicture, menuPicture } from "./pictures";
import { CAMPUS_UTC_OFFSET_MINUTES } from "@/widgets/data";

const MINUTE = 60_000;
const DAY = 1440 * MINUTE;
const OFFSET = CAMPUS_UTC_OFFSET_MINUTES * MINUTE;

const PLAN_DAYS = 10;
const LEAD_MINUTES = 15;
const DEADLINE_MINUTES = 30;
const SHORTEST_MEAL_MINUTES = 20;
const MORNING_MINUTES = 75;
// Days the college calendar gives no teaching number.
const NO_CLASS: ReadonlySet<AcademicEventCategory> = new Set(["holiday", "sports", "festival"]);
const DEADLINE_COLOR = "#FF7A6B";

const minuteOf = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};

/** "AB-211" as the map and doors write it: "AB 211". */
const roomName = ({ room = "" }: TimetableSlot) => room.replace(/^([A-Z]{2})-(?=\d)/, "$1 ");

const clock = (minuteOfDay: number) => {
  const hour = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;
  return `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${hour >= 12 ? "pm" : "am"}`;
};

const clockAt = (time: number) => clock(Math.floor((time + OFFSET) / MINUTE) % 1440);

/** Midnight on campus for the day that contains this moment. */
const campusMidnight = (time: number) => Math.floor((time + OFFSET) / DAY) * DAY - OFFSET;

const isoDate = (midnight: number) => new Date(midnight + OFFSET).toISOString().slice(0, 10);

/** Whether classes run on a campus date: between a term's first and last teaching days, and not a day off. */
export function isClassDay(date: string, terms: AcademicTermInfo[], events: AcademicEvent[]) {
  if (!terms.some(({ classes }) => classes && date >= classes.startsOn && date <= classes.endsOn)) return false;
  return !events.some((event) =>
    (NO_CLASS.has(event.category) || (event.category === "exam" && Boolean(event.endDate))) &&
    date >= event.date && date <= (event.endDate ?? event.date));
}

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
  deadlineLink: (event: TimelineEvent) => string;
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

function dayCards(midnight: number, input: LivePlanInput): LiveCard[] {
  const date = isoDate(midnight);
  if (!input.classDay(date)) return [];
  const day = new Date(midnight + OFFSET).getUTCDay();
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
    text: `First one at ${clock(opening)}`, before: "", during: "",
    from: at(opening - MORNING_MINUTES), start: at(opening - MORNING_MINUTES), end: at(opening - LEAD_MINUTES),
    picture: dayPicture(slots.map((slot) => ({
      time: clock(minuteOf(slot.startTime)), name: input.name(slot), room: roomName(slot), color: input.color(slot),
    }))),
  };

  return [morning, ...slots.flatMap((slot, index) => {
    const previous = slots[index - 1] ?? null;
    const start = minuteOf(slot.startTime);
    const end = minuteOf(slot.endTime);
    const title = input.name(slot);
    const color = input.color(slot);
    const walk = input.walk(slot, previous);
    const shared = { title, color, before: `Starts ${clock(start)}`, during: `Ends ${clock(end)}` };
    const meals = previous ? mealsBetween(minuteOf(previous.endTime), start, day, input.meals) : [];
    const cards: LiveCard[] = [{
      // Between classes with a meal, the next class counts down from the start of the break.
      ...shared, id: `class:${date}:${slot.id}`, kind: "class", text: roomName(slot),
      from: at(meals[0]?.opens ?? start - (walk ? 0 : LEAD_MINUTES)), start: at(start), end: at(end), link: "timetable",
      photo: input.photo(slot),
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
        before: "", during: `Until ${clock(minuteOf(meal.endTime))}`, link: "mess",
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
  return [
    ...Array.from({ length: PLAN_DAYS }, (_, index) => dayCards(today + index * DAY, input)).flat(),
    ...deadlineCards(input),
  ].filter((card) => card.end > input.now).sort((a, b) => a.from - b.from);
}
