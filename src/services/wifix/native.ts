import type { WifixStatus } from "@/types";
import { requireOptionalNativeModule } from "expo";

export interface WifixEngine {
  check(): Promise<WifixStatus>;
  signIn(byHand: boolean): Promise<WifixStatus>;
  signOut(): Promise<WifixStatus>;
  /** Hands over the campus login, or null to forget it, and turns auto reconnect on or off. */
  configure(username: string | null, password: string | null, auto: boolean): Promise<void>;
  /** Whether a sign-in shows a notification. Missing in 2.1.0. */
  setNotices?(on: boolean): Promise<void>;
  showSampleNotice?(): Promise<void>;
  /** What happened since the last call, as JSON. */
  takeEvents(): Promise<string>;
  /** The technical log. It stays where it is. */
  readTrace(): Promise<string>;
  addListener(event: "onWifiChange", listener: () => void): { remove(): void };
}

/** The module in 2.0.0 and earlier, which only carries requests. */
export interface WifixTransport {
  requestOnWifi(request: {
    url: string;
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    timeoutMs?: number;
  }): Promise<{ status: number; body: string; setCookies: string[] }>;
  resolveOnWifi(host: string): Promise<{ resolvedAddresses: string[] }>;
  getWifiNetworkState(): Promise<{ available: boolean; validated: boolean; captivePortal: boolean }>;
}

const found = requireOptionalNativeModule<Partial<WifixEngine & WifixTransport>>("WifixNetwork");

const isEngine = (module: Partial<WifixEngine>): module is WifixEngine => typeof module.signIn === "function";
const isTransport = (module: Partial<WifixTransport>): module is WifixTransport => typeof module.requestOnWifi === "function";

/** Null on the web and in 2.0.0 and earlier. */
export const wifixEngine = found && isEngine(found) ? found : null;
export const wifixTransport = found && isTransport(found) ? found : null;
