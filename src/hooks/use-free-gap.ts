import type { TimetableSlot } from "@/types";
import { nowMinute } from "@/utils/clock";
import { freeGap, type FreeGap } from "@/utils/free-gap";
import { useEffect, useState } from "react";

/** The free hour you are in, with the nearest classroom that stays empty until it ends. */
export function useFreeGap(slots: TimetableSlot[], now: Date, classDay: boolean): (FreeGap & { room: string | null }) | null {
  const gap = classDay ? freeGap(slots, now) : null;
  const day = now.getDay();
  const key = gap ? `${day}:${gap.until}:${gap.lastRoom}` : null;
  const { until, lastRoom } = gap ?? {};
  const [found, setFound] = useState<{ key: string; room: string | null } | null>(null);

  useEffect(() => {
    if (!key || until === undefined || lastRoom === undefined) return;
    let current = true;
    // The map data is large, so it loads only during a free hour.
    void import("@/utils/campus-map/free-now")
      .then(({ roomUntil }) => {
        if (current) setFound({ key, room: roomUntil(day, nowMinute(new Date()), until, lastRoom)?.tag ?? null });
      })
      .catch(() => undefined);
    return () => { current = false; };
  }, [key, day, until, lastRoom]);

  return gap && { ...gap, room: found?.key === key ? found?.room ?? null : null };
}
