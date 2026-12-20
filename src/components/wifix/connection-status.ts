import type { WifixConnectionState } from "@/types";

type ConnectionStatus = {
  title: string;
  action: "check" | "login" | "logout" | null;
};

export function getConnectionStatus(
  state: WifixConnectionState,
  campusPortalAvailable: boolean,
  message: string | null,
): ConnectionStatus {
  if (state === "idle" || state === "checking") {
    return { title: "Checking Wi-Fi…", action: null };
  }
  if (state === "error") {
    return { title: message || "Couldn’t connect", action: "check" };
  }
  if (state === "offline" && message === "WiFi turned off") {
    return { title: "Wi-Fi is off", action: "check" };
  }
  if (!campusPortalAvailable) {
    return { title: "No campus Wi-Fi", action: "check" };
  }
  if (state === "offline") {
    return { title: "No internet access", action: "check" };
  }
  if (state === "captive") {
    return { title: "Campus Wi-Fi available", action: "login" };
  }
  return { title: "Connected to campus Wi-Fi", action: "logout" };
}
