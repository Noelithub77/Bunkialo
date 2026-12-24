import type { ConnectionTone } from "@/components/wifix/connection-status";
import type { WifixEvent, WifixEventKind, WifixTrigger } from "@/types";
import type Ionicons from "@expo/vector-icons/Ionicons";

const triggers: Record<WifixTrigger, string> = {
  app: "You tapped Sign in.",
  tile: "You tapped the WiFi tile.",
  "android-screen": "You opened Android’s sign-in notice.",
  "app-opened": "You opened Bunkialo and Wi-Fi was waiting for a sign-in.",
  portal: "You joined campus Wi-Fi and it asked for a sign-in.",
  "session-ended": "Your last campus session had run out.",
  look: "A routine check found you signed out.",
  restart: "Your phone had restarted.",
  update: "Bunkialo had just been updated.",
};

/** The technical cause in words. Order matters: the first match wins. */
const causes: [RegExp, string][] = [
  [/timeout|timed out/i, "The campus portal took too long to answer."],
  [/ssl|cert/i, "The page couldn’t prove it was the campus portal, so nothing was sent."],
  [/address was not found|unknownhost/i, "The campus portal couldn’t be found on this Wi-Fi."],
  [/connect|end of stream|closed|reset|socket/i, "The campus portal hung up."],
];
const cause = ({ detail = "" }: WifixEvent) => causes.find(([pattern]) => pattern.test(detail))?.[1] ?? "The campus portal sent something unexpected.";

const length = (minutes = 0) => (minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60)} h`);

interface Words {
  icon: keyof typeof Ionicons.glyphMap;
  tone: ConnectionTone;
  title: string;
  why: (event: WifixEvent) => string;
}

const words: Record<WifixEventKind, Words> = {
  "signed-in": { icon: "checkmark", tone: "good", title: "Signed in", why: ({ by }) => (by ? triggers[by] : "") },
  "signed-in-offline": { icon: "cloud-offline-outline", tone: "bad", title: "Signed in, but no internet", why: () => "The portal let you in, then the internet didn’t answer." },
  "sign-in-failed": { icon: "alert", tone: "bad", title: "Couldn’t sign in", why: cause },
  refused: { icon: "key-outline", tone: "bad", title: "Password refused", why: () => "The portal didn’t accept your LMS password. WiFix won’t try it again by itself." },
  extended: { icon: "time-outline", tone: "good", title: "Kept you signed in", why: ({ minutes }) => `Your session was about to run out. It has ${length(minutes)} more.` },
  "signed-out": { icon: "log-out-outline", tone: "quiet", title: "Signed out", why: () => "You tapped Sign out." },
  "sign-out-failed": { icon: "alert", tone: "bad", title: "Couldn’t sign out", why: cause },
  "still-signed-in": { icon: "alert", tone: "bad", title: "Couldn’t sign out", why: () => "The portal agreed, but the internet stayed on." },
  open: { icon: "lock-open-outline", tone: "good", title: "No sign-in needed", why: () => "This Wi-Fi is open without the campus portal, so there was nothing to sign out of." },
  "no-internet": { icon: "cloud-offline-outline", tone: "bad", title: "No internet", why: () => "Wi-Fi was connected, but nothing answered." },
  vpn: { icon: "shield-outline", tone: "bad", title: "A VPN got in the way", why: () => "It kept WiFix from reaching the campus portal." },
};

/** Null for an event from a newer build that this version has no words for. */
export const describeEvent = (event: WifixEvent) => {
  const known = Object.hasOwn(words, event.event) ? words[event.event] : null;
  return known && { ...known, why: known.why(event) };
};

export interface EventRow {
  event: WifixEvent;
  /** How often the same thing happened in a row that day. The event is the latest. */
  times: number;
}

const dayOf = (at: number) => new Date(at).toDateString();

/** Days of events, newest first, with repeats folded into one row. */
export function eventDays(events: WifixEvent[]): { day: number; rows: EventRow[] }[] {
  const days: { day: number; rows: EventRow[] }[] = [];
  for (const event of events) {
    if (!describeEvent(event)) continue;
    const today = days.at(-1);
    const row = today && dayOf(today.day) === dayOf(event.at) ? today.rows.at(-1) : undefined;
    if (!today || !row) days.push({ day: event.at, rows: [{ event, times: 1 }] });
    else if (row.event.event === event.event && row.event.by === event.by) row.times += 1;
    else today.rows.push({ event, times: 1 });
  }
  return days;
}
