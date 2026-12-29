import type { AutopilotMoment, AutopilotSettings, NextMorning, TimetableSlot } from "@/types";
import { campusDate, campusMidnight, campusWeekday, DAY, MINUTE } from "./campus-day";
import { clockText, minuteOf } from "./clock";
import { roomName } from "./room-name";

/** Long enough that a week without opening the app still has its alarms. */
const PLAN_DAYS = 14;
export const LONGEST_LEAD_MINUTES = 120;
export const SHORTEST_LEAD_MINUTES = 15;
export const LEAD_STEP_MINUTES = 5;
const LONG_BREAK_MINUTES = 60;
const NUDGE_MINUTES = 10;
/** Classes this close together count as one, so the phone does not ring between them. */
const SHORT_WALK_MINUTES = 15;

export interface AutopilotInput {
  now: number;
  slots: TimetableSlot[];
  classDay: (date: string) => boolean;
  name: (slot: TimetableSlot) => string;
}

function classesOn(midnight: number, { slots, classDay }: AutopilotInput): TimetableSlot[] {
  if (!classDay(campusDate(midnight))) return [];
  return slots
    .filter((slot) => slot.dayOfWeek === campusWeekday(midnight) && minuteOf(slot.endTime) > minuteOf(slot.startTime))
    .sort((a, b) => minuteOf(a.startTime) - minuteOf(b.startTime));
}

const planDays = (now: number) => Array.from({ length: PLAN_DAYS }, (_, day) => campusMidnight(now) + day * DAY);

function dayMoments(midnight: number, input: AutopilotInput, settings: AutopilotSettings): AutopilotMoment[] {
  const classes = classesOn(midnight, input);
  if (classes.length === 0) return [];
  const at = (minute: number) => midnight + minute * MINUTE;
  const before = (kind: "wake" | "nudge", slot: TimetableSlot, lead: number): AutopilotMoment => {
    const start = minuteOf(slot.startTime);
    return {
      kind, at: at(start - lead), start: at(start), title: input.name(slot),
      detail: [clockText(start), roomName(slot.room)].filter(Boolean).join(", "),
    };
  };

  const moments: AutopilotMoment[] = [];
  if (campusDate(midnight) !== settings.skippedDate) moments.push(before("wake", classes[0], settings.leadMinutes));

  const blocks: { from: number; to: number }[] = [];
  for (const slot of classes) {
    const [from, to] = [minuteOf(slot.startTime), minuteOf(slot.endTime)];
    const block = blocks.at(-1);
    if (block && from - block.to >= LONG_BREAK_MINUTES && settings.vibrateAfterBreaks) {
      moments.push(before("nudge", slot, NUDGE_MINUTES));
    }
    if (block && from - block.to <= SHORT_WALK_MINUTES) block.to = Math.max(block.to, to);
    else blocks.push({ from, to });
  }
  if (settings.quietInClass) moments.push(...blocks.map(({ from, to }): AutopilotMoment => ({ kind: "quiet", at: at(from), until: at(to) })));
  return moments;
}

/** Everything the phone should do in the next two weeks, so it works while the app is closed. */
export function buildAutopilotPlan(input: AutopilotInput, settings: AutopilotSettings): AutopilotMoment[] {
  return planDays(input.now)
    .flatMap((midnight) => dayMoments(midnight, input, settings))
    .filter((moment) => (moment.kind === "quiet" ? moment.until : moment.at) > input.now)
    .sort((a, b) => a.at - b.at);
}

/** The next morning with an alarm still to come, skipped or not. */
export function nextMorning(input: AutopilotInput, leadMinutes: number): NextMorning | null {
  for (const midnight of planDays(input.now)) {
    const [first] = classesOn(midnight, input);
    if (!first) continue;
    const start = midnight + minuteOf(first.startTime) * MINUTE;
    if (start - leadMinutes * MINUTE > input.now) return { date: campusDate(midnight), start };
  }
  return null;
}

/** "1 hour", "45 min" or "1 h 30 min". */
export function leadText(minutes: number): string {
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  if (hours === 0) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} ${hours === 1 ? "hour" : "hours"}`;
}
