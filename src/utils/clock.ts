/** Minutes after midnight for "HH:MM". */
export const minuteOf = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};

/** A minute of the day the way people say it: ["9", "am"] or ["11:05", "am"]. */
export const clockParts = (minuteOfDay: number): [time: string, half: "am" | "pm"] => {
  const hour = Math.floor(minuteOfDay / 60) % 24;
  const minute = minuteOfDay % 60;
  return [`${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""}`, hour >= 12 ? "pm" : "am"];
};

export const clockText = (minuteOfDay: number) => clockParts(minuteOfDay).join(" ");

export const nowMinute = (now: Date) => now.getHours() * 60 + now.getMinutes();

/** The local calendar date as YYYY-MM-DD. */
export const localDate = (now: Date) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
