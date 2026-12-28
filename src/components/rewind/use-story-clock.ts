import { useReducedMotion } from "react-native-reanimated";
import { useEffect } from "react";
import { SETTLED } from "./scenes/player";

const IDLE_FRAME = 1 / 30;

/** Calls `draw` with the seconds since it last changed. Settled scenes need only half the frames. */
export function useStoryClock(draw: (time: number) => void) {
  const still = useReducedMotion();
  useEffect(() => {
    if (still) {
      draw(SETTLED);
      return;
    }
    const start = performance.now();
    let last = -1;
    let frame = requestAnimationFrame(function step() {
      const time = (performance.now() - start) / 1000;
      if (time < SETTLED || time - last >= IDLE_FRAME) {
        last = time;
        draw(time);
      }
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [draw, still]);
}
