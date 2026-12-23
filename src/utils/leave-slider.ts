import { localDate, nowMinute } from "./clock";
import { momentOf } from "./leave";
import type { LeaveTrip } from "@/types";

/** One end of the trip: a day column, and how far down it, from 0 at the top to 1 at the bottom. */
export interface Edge {
  day: number;
  y: number;
}

/** The part of a day the columns show, in minutes after midnight. */
export interface Hours {
  from: number;
  to: number;
}

const STEP = 30;
const DAY_HOURS: Hours = { from: 9 * 60, to: 22 * 60 };

/** Morning to night, stretched when a repeated leave starts earlier or ends later. */
export function hoursFor({ exitAt, returnAt }: LeaveTrip): Hours {
  const minutes = [exitAt, returnAt].map((time) => nowMinute(new Date(time)));
  return {
    from: Math.min(DAY_HOURS.from, ...minutes.map((minute) => Math.floor(minute / 60) * 60)),
    to: Math.max(DAY_HOURS.to, ...minutes.map((minute) => Math.ceil(minute / 60) * 60)),
  };
}

export const edgeAt = (time: number, dates: string[], { from, to }: Hours): Edge => ({
  day: Math.max(0, dates.indexOf(localDate(new Date(time)))),
  y: Math.min(1, Math.max(0, (nowMinute(new Date(time)) - from) / (to - from))),
});

/** The half hour nearest to a height. */
export const minuteAt = (y: number, { from, to }: Hours) => {
  "worklet";
  return from + Math.round((y * (to - from)) / STEP) * STEP;
};

export const edgeTime = (day: number, minute: number, dates: string[]) => momentOf(dates[day], minute);

/**
 * Where an edge lands for a finger at `x` and a height `y`. The column changes only once the finger
 * is well into the next one. Past the bottom carries on into the next morning, past the top into
 * the evening before.
 */
export function dragEdge(x: number, y: number, column: number, width: number, gap: number, days: number): Edge & { column: number } {
  "worklet";
  const step = width + gap;
  const middle = column * step + width / 2;
  const next = Math.abs(x - middle) > step * 0.62
    ? Math.min(days - 1, Math.max(0, Math.round((x - width / 2) / step)))
    : column;
  let day = next;
  let height = y;
  if (y > 1 && next < days - 1) {
    day = next + 1;
    height = y - 1;
  } else if (y < 0 && next > 0) {
    day = next - 1;
    height = y + 1;
  }
  return { column: next, day, y: Math.min(1, Math.max(0, height)) };
}

/** How much of a day's column the trip covers, as top and bottom heights. */
export function coverage(day: number, start: Edge, end: Edge): [top: number, bottom: number] {
  "worklet";
  return [
    day < start.day ? 1 : day === start.day ? start.y : 0,
    day > end.day ? 0 : day === end.day ? end.y : 1,
  ];
}
