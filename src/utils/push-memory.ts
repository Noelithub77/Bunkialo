/** What this browser already told the server about notices, so it is not said again each time the app opens. */
type PushMemory = { endpoint?: string; savedAt?: number };

const KEY = "bunkialo_push_v1";

export const readPushMemory = (): PushMemory => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return typeof value === "object" && value !== null ? value : {};
  } catch {
    return {};
  }
};

export const rememberPush = (change: PushMemory): void =>
  localStorage.setItem(KEY, JSON.stringify({ ...readPushMemory(), ...change }));

/** The reminders waiting on the server, as the last sync said. Read once, because later changes are not in it. */
let reminders: string[] | null = null;
export const rememberReminders = (ids: string[]): void => { reminders = ids; };
export const takeReminders = (): string[] | null => {
  const ids = reminders;
  reminders = null;
  return ids;
};

/** A new sign-in may start with an empty server, so everything is told again. */
export const forgetPush = (): void => {
  reminders = null;
  localStorage.removeItem(KEY);
};
