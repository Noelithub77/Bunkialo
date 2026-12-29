import { CAMPUS_UTC_OFFSET_MINUTES } from "@/widgets/data";

export const MINUTE = 60_000;
export const DAY = 1440 * MINUTE;
export const CAMPUS_OFFSET = CAMPUS_UTC_OFFSET_MINUTES * MINUTE;

/** Midnight on campus for the day that contains this moment. */
export const campusMidnight = (time: number) => Math.floor((time + CAMPUS_OFFSET) / DAY) * DAY - CAMPUS_OFFSET;

/** The campus date as YYYY-MM-DD. */
export const campusDate = (time: number) => new Date(time + CAMPUS_OFFSET).toISOString().slice(0, 10);

export const campusWeekday = (time: number) => new Date(time + CAMPUS_OFFSET).getUTCDay();

export const campusMinute = (time: number) => Math.floor((time + CAMPUS_OFFSET) / MINUTE) % 1440;
