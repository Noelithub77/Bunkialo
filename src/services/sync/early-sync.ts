/** The first sync, which arrives with the attendance sign-in. Used once, and only right after it. */
let early: { at: number; payload: unknown } | null = null;

export const keepEarlySync = (payload: unknown): void => {
  early = payload ? { at: Date.now(), payload } : null;
};

export const takeEarlySync = (): unknown => {
  const kept = early;
  early = null;
  return kept && Date.now() - kept.at < 60_000 ? kept.payload : null;
};
