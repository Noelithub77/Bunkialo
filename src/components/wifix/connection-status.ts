import type { WifixConnectionState } from "@/types";

type ConnectionStatus = {
  title: string;
  detail: string;
  action: "check" | "login" | "logout" | null;
};

export function getConnectionStatus(
  state: WifixConnectionState,
  campusPortalAvailable: boolean,
  message: string | null,
): ConnectionStatus {
  if (state === "idle" || state === "checking") {
    return { title: "Checking Wi-Fi…", detail: "", action: null };
  }
  if (state === "error") {
    return {
      title: "Couldn’t connect",
      detail: message || "See connection logs for details.",
      action: "check",
    };
  }
  if (state === "offline" && message === "WiFi turned off") {
    return { title: "Wi-Fi is off", detail: "Turn on Wi-Fi to connect.", action: "check" };
  }
  if (!campusPortalAvailable) {
    return { title: "No campus Wi-Fi", detail: "Join campus Wi-Fi to sign in.", action: "check" };
  }
  if (state === "offline") {
    return { title: "No internet access", detail: "Check your Wi-Fi connection.", action: "check" };
  }
  if (state === "captive") {
    return { title: "Campus Wi-Fi", detail: "Sign in to get internet access.", action: "login" };
  }
  return { title: "Connected", detail: "Campus Wi-Fi", action: "logout" };
}
