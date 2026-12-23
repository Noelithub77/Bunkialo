import { useWifixLogStore } from "@/stores/wifix-log-store";
import type { WifixAction, WifixStatus } from "@/types";
import { wifixEngine } from "./native";

const olderBuilds = () => import("./older-builds");

/** Moves what WiFix did, also while the app was closed, into the connection log. */
export const collectWifixLog = async (): Promise<void> => {
  if (!wifixEngine) return;
  const lines = JSON.parse(await wifixEngine.takeLog()) as { at: number; message: string; type: "info" | "success" | "error" }[];
  if (lines.length > 0) useWifixLogStore.getState().addLines(lines);
};

export const runWifix = async (action: WifixAction): Promise<WifixStatus> => {
  const engine = wifixEngine;
  if (!engine) {
    const { check, signIn, signOut } = await olderBuilds();
    if (action === "check") return check();
    return action === "logout" ? signOut() : signIn();
  }
  const run = {
    check: () => engine.check(),
    auto: () => engine.signIn(false),
    login: () => engine.signIn(true),
    logout: () => engine.signOut(),
  };
  const status = await run[action]();
  await collectWifixLog();
  return status;
};

/** Calls back when Wi-Fi comes, goes, or changes between working and asking for a sign-in. */
export const watchWifi = (onChange: () => void): (() => void) => {
  const subscription = wifixEngine?.addListener("onWifiChange", onChange);
  return () => subscription?.remove();
};
