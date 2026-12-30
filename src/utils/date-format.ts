import { CAMPUS_OFFSET } from "./campus-day";

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;
const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const parseIsoDateLocal = (iso: string): Date => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  return new Date(iso);
};

/** Formats an ISO date string as "EEE d MMM yyyy" (e.g. "Thu 1 Oct 2026"). */
export const formatAttendanceSessionDate = (isoDate: string): string => {
  const date = parseIsoDateLocal(isoDate);
  return `${SHORT_DAYS[date.getDay()]} ${date.getDate()} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
};

/** Formats an ISO date string as "dd MMM yyyy" (e.g. "01 Oct 2026"). */
export const formatDayMonthYear = (isoDate: string): string => {
  const date = parseIsoDateLocal(isoDate);
  const day = String(date.getDate()).padStart(2, "0");
  return `${day} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
};

/** Formats an ISO date string as a weekday (e.g. "Thu"). */
export const formatWeekday = (isoDate: string): string => {
  const date = parseIsoDateLocal(isoDate);
  return SHORT_DAYS[date.getDay()];
};

/** Compact relative timestamp (e.g. "5m", "2h", "3d"). */
export const formatCompactDistanceToNow = (timestamp: string): string => {
  const parsedMs = Date.parse(timestamp);
  if (!Number.isFinite(parsedMs)) return "";
  const diffSec = Math.max(0, Math.round(Math.abs(Date.now() - parsedMs) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d`;
  const diffMonths = Math.round(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}mo`;
  return `${Math.max(1, Math.round(diffDays / 365))}y`;
};

/** Human-readable relative time with suffix (e.g. "5 minutes ago"). */
export const formatDistanceToNowWithSuffix = (
  timestamp: number | string,
): string => {
  const timestampMs =
    typeof timestamp === "number" ? timestamp : Date.parse(timestamp);
  if (!Number.isFinite(timestampMs)) return "";
  const diffSec = Math.round((Date.now() - timestampMs) / 1000);
  const absSec = Math.abs(diffSec);
  const inPast = diffSec >= 0;
  const wrap = (label: string) => (inPast ? `${label} ago` : `in ${label}`);

  if (absSec < 45) return wrap("less than a minute");
  const absMin = Math.round(absSec / 60);
  if (absMin === 1) return wrap("1 minute");
  if (absMin < 45) return wrap(`${absMin} minutes`);
  const absHours = Math.round(absMin / 60);
  if (absHours === 1) return wrap("about 1 hour");
  if (absHours < 24) return wrap(`about ${absHours} hours`);
  const absDays = Math.round(absHours / 24);
  if (absDays === 1) return wrap("1 day");
  if (absDays < 30) return wrap(`${absDays} days`);
  const absMonths = Math.round(absDays / 30);
  if (absMonths === 1) return wrap("about 1 month");
  if (absMonths < 12) return wrap(`${absMonths} months`);
  const absYears = Math.max(1, Math.round(absDays / 365));
  return wrap(absYears === 1 ? "about 1 year" : `${absYears} years`);
};

const MOODLE_DATE_RE =
  /^(?:[A-Za-z]+,\s*)?(\d{1,2})\s+([A-Za-z]+)\s+(\d{4}),\s*(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i;

/**
 * Reads Moodle's dates, such as "Thursday, 1 October 2026, 11:59 PM". They name no timezone and are always campus
 * time, so the clock of the device or of the Worker (UTC) must not decide.
 */
export const parseMoodleDateString = (value: string): number | null => {
  const match = MOODLE_DATE_RE.exec(value.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = MONTH_INDEX[match[2].toLowerCase()];
  const year = Number(match[3]);
  let hour = Number(match[4]);
  const minute = Number(match[5]);
  const meridiem = match[6]?.toUpperCase();

  if (month === undefined || minute > 59) return null;
  if (meridiem ? hour < 1 || hour > 12 : hour > 23) return null;
  if (meridiem === "PM" && hour !== 12) hour += 12;
  if (meridiem === "AM" && hour === 12) hour = 0;

  const date = new Date(Date.UTC(year, month, day, hour, minute));
  // A day the month does not have, such as 31 June, rolls over.
  if (date.getUTCMonth() !== month || date.getUTCDate() !== day) return null;
  return date.getTime() - CAMPUS_OFFSET;
};
