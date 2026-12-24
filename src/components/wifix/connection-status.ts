import type { Colors } from "@/constants/theme";
import type { WifixAction, WifixStatus } from "@/types";

export type ConnectionTone = "good" | "needs-you" | "bad" | "quiet";

export const toneInk = (theme: typeof Colors.light, tone: ConnectionTone) =>
  ({ good: theme.goodInk, "needs-you": theme.amberInk, bad: theme.dangerInk, quiet: theme.textSecondary })[tone];

type Connection = {
  title: string;
  /** What the button does. */
  action: Exclude<WifixAction, "auto">;
  tone: ConnectionTone;
};

const problems: Record<Exclude<NonNullable<WifixStatus["problem"]>, "vpn">, Connection | null> = {
  "no-account": { title: "Sign in to Bunkialo first", action: "check", tone: "bad" },
  rejected: { title: "The portal refused your password", action: "login", tone: "bad" },
  unreachable: { title: "The campus portal didn’t answer", action: "check", tone: "bad" },
  "signed-out": null,
  open: { title: "Connected, no sign-in needed", action: "check", tone: "good" },
};

/** Behind a VPN that hides the campus portal. The phone can still be online through it. */
const behindVpn: Record<WifixStatus["state"], Connection> = {
  "no-wifi": { title: "Not connected to Wi-Fi", action: "check", tone: "quiet" },
  online: { title: "Connected, VPN on", action: "check", tone: "good" },
  captive: { title: "Turn off your VPN to sign in", action: "check", tone: "needs-you" },
  offline: { title: "No internet through your VPN", action: "check", tone: "bad" },
};

/** What the Wi-Fi can do, in words, and the one useful thing to do about it. */
export function getConnection({ state, campus, problem }: WifixStatus): Connection {
  if (problem === "vpn") return behindVpn[state];
  const trouble = problem && problems[problem];
  if (trouble) return trouble;
  if (state === "no-wifi") return { title: "Not connected to Wi-Fi", action: "check", tone: "quiet" };
  // Never send the campus login to a portal that is not the campus one.
  if (!campus) return { title: "Not on campus Wi-Fi", action: "check", tone: "quiet" };
  if (state === "offline") return { title: "No internet access", action: "check", tone: "bad" };
  if (state === "captive") return { title: "Sign-in needed", action: "login", tone: "needs-you" };
  return { title: "Connected to campus Wi-Fi", action: "logout", tone: "good" };
}
