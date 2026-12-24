import { StatusLine, StatusMark } from "@/components/dashboard/status-line";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { getConnection, toneInk } from "@/components/wifix/connection-status";
import { useWatchedWifi } from "@/components/wifix/use-watched-wifi";
import type { Colors } from "@/constants/theme";
import { useWifixStatus } from "@/stores/wifix-status-store";
import { useWifixStore } from "@/stores/wifix-store";
import type { WifixAction } from "@/types";
import { scheduleDeferredTask } from "@/utils/scheduling";
import { router } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";

const busy: Record<WifixAction, string> = {
  check: "Checking...",
  auto: "Checking...",
  login: "Signing in...",
  logout: "Signing out...",
};
const buttons = { check: "Retry", login: "Sign in", logout: "Sign out" } as const;

const start = async (action: WifixAction) => {
  const status = await useWifixStatus.getState().run(action);
  if (action === "login" && status?.state === "online") Toast.show("Signed in to campus Wi-Fi", { type: "success", position: "top" });
  if (action === "logout" && status?.state === "captive") Toast.show("Signed out of campus Wi-Fi", { type: "success", position: "top" });
  if (action === "logout" && status?.problem === "vpn") Toast.show("Turn off your VPN to sign out", { type: "error", position: "top" });
};

const lookFirst = () => void start(useWifixStore.getState().autoReconnectEnabled ? "auto" : "check");

export function WifixQuickAction({ theme }: { theme: typeof Colors.light }) {
  const { status, doing } = useWifixStatus();
  useWatchedWifi();

  useEffect(() => {
    let settled: (() => void) | undefined;
    const task = scheduleDeferredTask(() => {
      if (useWifixStore.persist.hasHydrated()) lookFirst();
      else settled = useWifixStore.persist.onFinishHydration(lookFirst);
    });
    return () => {
      task.cancel();
      settled?.();
    };
  }, []);

  const connection = status && getConnection(status);
  const color = doing || !connection ? theme.textSecondary : toneInk(theme, connection.tone);
  const signedIn = connection?.action === "logout";
  // Away from campus, or on Wi-Fi that needs no sign-in, there is nothing to do, so the line has no button.
  const label = connection && (signedIn || connection.tone === "needs-you" || connection.tone === "bad") ? buttons[connection.action] : null;

  return (
    <View className="-mt-1.5 mb-5">
      <StatusLine
        mark={<StatusMark icon="wifi" color={color} />} title="Campus WiFi" opens="WiFix"
        detail={doing || !connection ? busy[doing ?? "check"] : signedIn ? "Connected" : connection.title}
        busy={doing !== null || !connection}
        action={connection && label ? { label, hint: `${label}, campus WiFi`, quiet: connection.action !== "login", onPress: () => void start(connection.action) } : null}
        onPress={() => router.push("/wifix")}
      />
    </View>
  );
}
