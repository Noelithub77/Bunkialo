const STEPS = 8;

/** Gradient colours that follow a curve, because a few straight stops leave a visible band on black. */
export function fadeStops(color: string, alphaAt: (part: number) => number) {
  const stop = (step: number) => color + Math.round(alphaAt(step / STEPS) * 255).toString(16).padStart(2, "0");
  return [stop(0), stop(1), ...Array.from({ length: STEPS - 1 }, (_, step) => stop(step + 2))] as const;
}
