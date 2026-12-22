import { ANDROID_PACKAGE, WEB_APP_URL } from "@/constants/links";
import type { ClassTime, DayOfWeek } from "@/types";
import { TEACHING_HOURS } from "./class-days";
import { minuteOf, nowMinute } from "./clock";

export const FRIENDS_ROUTE = "/friends";

/** A stretch of classes, in minutes after midnight. */
export type Busy = [day: number, start: number, end: number];
export type Span = [start: number, end: number];

export interface SharedTimetable {
  /** The term the times belong to, so an old link never shows wrong hours. */
  term: string;
  /** The sender's institute email, or roll number without one. Older links hold a typed name. */
  name: string;
  busy: Busy[];
}

const SHORTEST_BREAK_MINUTES = 20;
const MOST_SPANS = 60;
const NAME_LENGTH = 64;

const tidyName = (name: string) => name.replace(/[\p{C}~]/gu, "").trim().slice(0, NAME_LENGTH);

/** Joins classes that touch or overlap. */
function merged(spans: Span[]): Span[] {
  const result: Span[] = [];
  for (const [start, end] of [...spans].sort((a, b) => a[0] - b[0])) {
    const last = result.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else result.push([start, end]);
  }
  return result;
}

const onDay = (busy: Busy[], day: number): Span[] => busy.filter((entry) => entry[0] === day).map(([, start, end]) => [start, end]);

/** Only when classes are on. Courses and rooms stay on the phone. */
export const busyTimes = (slots: ClassTime[]): Busy[] =>
  [0, 1, 2, 3, 4, 5, 6].flatMap((day) =>
    merged(slots.filter(({ dayOfWeek }) => dayOfWeek === day).map(({ startTime, endTime }) => [minuteOf(startTime), minuteOf(endTime)]))
      .map(([start, end]): Busy => [day, start, end]));

const pack = (minute: number) => minute.toString(36).padStart(3, "0");

export function shareLink({ term, name, busy }: SharedTimetable): string {
  const times = busy.map(([day, start, end]) => `${day}${pack(start)}${pack(end)}`).join("");
  return `${WEB_APP_URL}${FRIENDS_ROUTE}?d=${encodeURIComponent([term, times, tidyName(name)].join("~"))}`;
}

/** Reads the part of a link after "d=". Anything unexpected is refused. */
export function readShared(data: string): SharedTimetable | null {
  const [term, times, rawName, ...rest] = data.split("~");
  const name = tidyName(rawName ?? "");
  if (rest.length || !name || !/^[\w-]{1,24}$/.test(term) || !/^([0-6][0-9a-z]{6})+$/.test(times ?? "")) return null;
  const busy = (times.match(/.{7}/g) ?? []).map((entry): Busy =>
    [Number(entry[0]), parseInt(entry.slice(1, 4), 36), parseInt(entry.slice(4), 36)]);
  if (busy.length > MOST_SPANS || busy.some(([, start, end]) => start >= end || end > 1440)) return null;
  return { term, name, busy };
}

/**
 * Opens a link's data in the installed app from an Android browser. Without the
 * app, the browser goes to `fallback`, or to the Play Store when there is none.
 */
export const androidAppLink = (data: string, fallback?: string) =>
  `intent:/${FRIENDS_ROUTE}?d=${encodeURIComponent(data)}#Intent;scheme=bunkialo;package=${ANDROID_PACKAGE};${
    fallback ? `S.browser_fallback_url=${encodeURIComponent(fallback)};` : ""}end`;

/** Finds a timetable link inside a pasted message. */
export function readSharedText(text: string): SharedTimetable | null {
  const data = /\/friends\?d=([^\s&#]+)/.exec(text)?.[1];
  if (!data) return null;
  try {
    return readShared(decodeURIComponent(data));
  } catch {
    return null;
  }
}

/** When everyone is free on a day, within teaching hours. */
export function freeTogether(people: Busy[][], day: number): Span[] {
  const free: Span[] = [];
  let from: number = TEACHING_HOURS.start;
  for (const [start, end] of merged(people.flatMap((busy) => onDay(busy, day)))) {
    if (Math.min(start, TEACHING_HOURS.end) - from >= SHORTEST_BREAK_MINUTES) free.push([from, Math.min(start, TEACHING_HOURS.end)]);
    from = Math.max(from, end);
  }
  if (TEACHING_HOURS.end - from >= SHORTEST_BREAK_MINUTES) free.push([from, TEACHING_HOURS.end]);
  return free;
}

/** Today, or the next class day once today's classes are over. */
export const openingDay = (now: Date): DayOfWeek =>
  ([1, 1, 2, 3, 4, 5, 1] as const)[(now.getDay() + (nowMinute(now) >= TEACHING_HOURS.end ? 1 : 0)) % 7];
