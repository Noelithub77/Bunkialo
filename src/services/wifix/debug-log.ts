import { useWifixLogStore } from "@/stores/wifix-log-store";
import { useWifixStatus } from "@/stores/wifix-status-store";
import { useWifixStore } from "@/stores/wifix-store";
import * as Application from "expo-application";
import * as Updates from "expo-updates";
import { Platform } from "react-native";
import { collectWifixLog } from ".";
import { wifixEngine } from "./native";

const time = (at: number) => {
  const date = new Date(at);
  return new Date(at - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 23).replace("T", " ");
};

/** Everything needed to find a fault, as text for a developer or an AI. It holds no login and no session address. */
export async function wifixDebugLog(): Promise<string> {
  await collectWifixLog();
  const trace = await wifixEngine?.readTrace();
  const { status } = useWifixStatus.getState();
  const { events } = useWifixLogStore.getState();
  return [
    "Bunkialo WiFix log",
    `app: ${Application.nativeApplicationVersion} (${Application.nativeBuildVersion}), update ${Updates.updateId ?? "built in"}`,
    `phone: ${Platform.OS === "android" ? `${Platform.constants.Manufacturer} ${Platform.constants.Model}, ` : ""}Android API ${Platform.Version}`,
    `engine: ${wifixEngine ? "native" : "2.0.0 and earlier"}, auto reconnect ${useWifixStore.getState().autoReconnectEnabled ? "on" : "off"}`,
    `now: ${time(Date.now())}, ${JSON.stringify(status)}`,
    "",
    "events, newest first",
    ...events.map(({ at, ...event }) => `${time(at)} ${JSON.stringify(event)}`),
    ...(trace ? ["", "trace, oldest first", trace.trimEnd()] : []),
    // An address on the portal carries the session after its question mark.
  ].join("\n").replace(/(https?:\/\/[^\s"?]+)\?[^\s"]*/g, "$1");
}
