import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

/** The current time, updated on each new minute while the screen is open. */
export function useMinute(): [now: Date, refresh: () => void] {
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setTimeout>;
      const tick = () => {
        setNow(new Date());
        timer = setTimeout(tick, 60_000 - (Date.now() % 60_000));
      };
      tick();
      return () => clearTimeout(timer);
    }, []),
  );
  return [now, useCallback(() => setNow(new Date()), [])];
}
