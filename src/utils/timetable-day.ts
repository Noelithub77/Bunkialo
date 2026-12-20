import { timetableTimeToMinutes } from "@/stores/timetable-store-helpers";
import type { DayOfWeek, TimetableSlot } from "@/types";
import { pendingPeriods, type PendingPeriod, type ResolvedTimetable } from "./published-timetable";

type Divider = {
  divider: "lunch" | "break";
  id: string;
  startTime: string;
  endTime: string;
};

type Period = TimetableSlot | PendingPeriod | Divider;

// Lunch and free periods belong only to the day view, never to exported classes.
export function dayPeriods(slots: TimetableSlot[], timetable: ResolvedTimetable, day: DayOfWeek) {
  const periods: Period[] = [
    ...slots.filter((slot) => slot.dayOfWeek === day),
    ...pendingPeriods(timetable, day),
  ];
  if (periods.length && timetable.lunch) {
    periods.push({ id: "lunch", divider: "lunch", ...timetable.lunch });
  }
  periods.sort((a, b) => a.startTime.localeCompare(b.startTime));

  const rows: { slot: Period; gapMinutes: number }[] = [];
  let end = "";
  for (const [index, slot] of periods.entries()) {
    const gapMinutes = end ? timetableTimeToMinutes(slot.startTime) - timetableTimeToMinutes(end) : 0;
    // Skip free time outside the first and last class when lunch is at an edge.
    const outsideClasses = (index === 1 && "divider" in periods[0]) ||
      (index === periods.length - 1 && "divider" in slot);
    if (gapMinutes >= 30 && !outsideClasses) {
      rows.push({
        slot: { id: `break-${end}`, divider: "break", startTime: end, endTime: slot.startTime },
        gapMinutes,
      });
    }
    rows.push({ slot, gapMinutes });
    if (slot.endTime > end) end = slot.endTime;
  }
  return rows;
}
