import { StatusLine, StatusMark } from "@/components/dashboard/status-line";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { getConnection } from "@/components/wifix/connection-status";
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
  const inks = { good: theme.goodInk, "needs-you": theme.amberInk, bad: theme.dangerInk, quiet: theme.textSecondary };
  const color = doing || !connection ? theme.textSecondary : inks[connection.tone];
  // Away from campus there is nothing to do, so the line has no button.
  const label = connection && connection.tone !== "quiet" ? buttons[connection.action] : null;

  return (
    <View className="-mt-1.5 mb-5">
      <StatusLine
        mark={<StatusMark icon="wifi" color={color} />} title="Campus WiFi" opens="WiFix"
        detail={doing || !connection ? busy[doing ?? "check"] : connection.tone === "good" ? "Connected" : connection.title}
        busy={doing !== null || !connection}
        action={connection && label ? { label, hint: `${label}, campus WiFi`, quiet: connection.action !== "login", onPress: () => void start(connection.action) } : null}
        onPress={() => router.push("/wifix")}
      />
    </View>
  );
}
