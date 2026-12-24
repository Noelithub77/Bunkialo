/** What the phone's Wi-Fi can do right now. */
export type WifixState = "no-wifi" | "online" | "captive" | "offline";

export type WifixProblem =
  | "no-account"
  | "rejected"
  | "unreachable"
  | "vpn"
  | "signed-out"
  /** Online without the portal, so there is nothing to sign out of. */
  | "open";

export interface WifixStatus {
  state: WifixState;
  /** The campus portal answers on this Wi-Fi. */
  campus: boolean;
  problem: WifixProblem | null;
}

/** "auto" signs in only when auto reconnect may: never after a sign-out by hand or a refused password. */
export type WifixAction = "check" | "auto" | "login" | "logout";

/** What set a sign-in off. The native engine names the same ones. */
export type WifixTrigger =
  | "app"
  | "tile"
  | "android-screen"
  | "app-opened"
  | "portal"
  | "session-ended"
  | "look"
  | "restart"
  | "update";

export type WifixEventKind =
  | "signed-in"
  | "signed-in-offline"
  | "sign-in-failed"
  | "refused"
  | "extended"
  | "signed-out"
  | "sign-out-failed"
  | "still-signed-in"
  | "open"
  | "no-internet"
  | "vpn";

/** One thing WiFix did or met, without the words for it. */
export interface WifixEvent {
  at: number;
  event: WifixEventKind;
  by?: WifixTrigger;
  /** The technical cause, for the copied log only. */
  detail?: string;
  /** How much longer the campus session lasts. */
  minutes?: number;
}
