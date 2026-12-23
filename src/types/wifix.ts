/** What the phone's Wi-Fi can do right now. */
export type WifixState = "no-wifi" | "online" | "captive" | "offline";

export type WifixProblem =
  | "no-account"
  | "rejected"
  | "unreachable"
  | "vpn"
  | "signed-out";

export interface WifixStatus {
  state: WifixState;
  /** The campus portal answers on this Wi-Fi. */
  campus: boolean;
  problem: WifixProblem | null;
}

/** "auto" signs in only when auto reconnect may: never after a sign-out by hand or a refused password. */
export type WifixAction = "check" | "auto" | "login" | "logout";
