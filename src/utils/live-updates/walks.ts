import { walkPicture } from "@/components/campus-map/walk-picture";
import type { CampusPlace, TimetableSlot } from "@/types";
import { placesFromText } from "@/utils/campus-map/places";
import type { LivePlanInput } from "./plan";

const STILL_THERE_MINUTES = 30;

const placeOf = (slot: TimetableSlot | null): CampusPlace | undefined => placesFromText(slot?.room ?? "")[0];

const minuteOf = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};

/** Draws the way to classes held away from the usual classroom, once per pair of rooms. */
export function createWalks(slots: TimetableSlot[]): LivePlanInput["walk"] {
  const visits = new Map<string, { place: CampusPlace; count: number }>();
  for (const slot of slots) {
    const place = placeOf(slot);
    if (place) visits.set(place.id, { place, count: (visits.get(place.id)?.count ?? 0) + 1 });
  }
  const usual = [...visits.values()].sort((a, b) => b.count - a.count)[0]?.place;
  const drawn = new Map<string, ReturnType<typeof walkPicture>>();

  return (slot, previous) => {
    const to = placeOf(slot);
    if (!to || !usual || to.id === usual.id) return null;
    const stayed = previous && minuteOf(slot.startTime) - minuteOf(previous.endTime) <= STILL_THERE_MINUTES;
    const from = (stayed && placeOf(previous)) || usual;
    if (from.id === to.id) return null;
    const key = `${from.id}>${to.id}`;
    if (!drawn.has(key)) drawn.set(key, walkPicture(from, to));
    return drawn.get(key) ?? null;
  };
}
