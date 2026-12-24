import type { WifixAction, WifixStatus } from "@/types";

export type ConnectionTone = "good" | "needs-you" | "bad" | "quiet";

type Connection = {
  title: string;
  /** What the button does. */
  action: Exclude<WifixAction, "auto">;
  tone: ConnectionTone;
};

const problems: Record<NonNullable<WifixStatus["problem"]>, Connection | null> = {
  "no-account": { title: "Sign in to Bunkialo first", action: "check", tone: "bad" },
  rejected: { title: "The portal refused your password", action: "login", tone: "bad" },
  unreachable: { title: "The campus portal didn’t answer", action: "check", tone: "bad" },
  vpn: { title: "A VPN is blocking WiFix", action: "check", tone: "bad" },
  "signed-out": null,
};

/** What the Wi-Fi can do, in words, and the one useful thing to do about it. */
export function getConnection({ state, campus, problem }: WifixStatus): Connection {
  const trouble = problem && problems[problem];
  if (trouble) return trouble;
  if (state === "no-wifi") return { title: "Not connected to Wi-Fi", action: "check", tone: "quiet" };
  // Never send the campus login to a portal that is not the campus one.
  if (!campus) return { title: "Not on campus Wi-Fi", action: "check", tone: "quiet" };
  if (state === "offline") return { title: "No internet access", action: "check", tone: "bad" };
  if (state === "captive") return { title: "Sign-in needed", action: "login", tone: "needs-you" };
  return { title: "Connected to campus Wi-Fi", action: "logout", tone: "good" };
}
