/** What this browser already told the server about notices, so it is not said again each time the app opens. */
type PushMemory = { checkedAt?: number; endpoint?: string; savedAt?: number };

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

/** A new sign-in may start with an empty server, so everything is told again. */
export const forgetPush = (): void => localStorage.removeItem(KEY);
