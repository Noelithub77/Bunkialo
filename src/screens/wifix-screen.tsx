import { syncWifix } from "@/background/wifix-background";
import { RowDivider, SettingRow, SettingsGroup } from "@/components/settings/setting-row";
import { WifixNoticeRow, WifixReconnectRow } from "@/components/settings/wifix-settings-section";
import { ExternalLink } from "@/components/shared/external-link";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { Container } from "@/components/ui/container";
import { WifixLogModal } from "@/components/wifix";
import { getConnection } from "@/components/wifix/connection-status";
import { useWatchedWifi } from "@/components/wifix/use-watched-wifi";
import { WifixLogo } from "@/components/wifix/wifix-logo";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { haptic } from "@/utils/haptics";
import { requestNotificationPermissions } from "@/utils/notifications";
import { collectWifixLog } from "@/services/wifix";
import { wifixEngine } from "@/services/wifix/native";
import { useWifixStatus } from "@/stores/wifix-status-store";
import { useWifixStore } from "@/stores/wifix-store";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/text";

const actions = {
  check: { label: "Check again", icon: "refresh-outline", busy: "Checking Wi-Fi…" },
  login: { label: "Sign in", icon: "log-in-outline", busy: "Signing in…" },
  logout: { label: "Sign out", icon: "log-out-outline", busy: "Signing out…" },
} as const;

async function act(action: keyof typeof actions) {
  const status = await useWifixStatus.getState().run(action);
  if (!status || action === "check") return;
  // The page itself says when this Wi-Fi needs no sign-in.
  if (status.problem === "open") return haptic("selection");
  const done = status.state === (action === "login" ? "online" : "captive");
  haptic(done ? "success" : "error");
  if (action === "logout") {
    const failed = status.problem === "vpn" ? "Turn off your VPN to sign out" : "Couldn’t sign out. Try again.";
    Toast.show(done ? "Signed out of campus Wi-Fi" : failed, { type: done ? "success" : "error" });
  }
}

export default function WifixScreen({ signIn = false }: { signIn?: boolean }) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const autoReconnectEnabled = useWifixStore((state) => state.autoReconnectEnabled);
  const signInNoticeEnabled = useWifixStore((state) => state.signInNoticeEnabled);
  const [showLogs, setShowLogs] = useState(false);
  const { status, doing } = useWifixStatus();
  useWatchedWifi();

  useEffect(() => {
    void act(signIn ? "login" : "check");
  }, [signIn]);

  const toggleReconnect = (enabled: boolean) => {
    useWifixStore.getState().setAutoReconnectEnabled(enabled);
    void syncWifix().catch(() => {
      Toast.show("Couldn’t update background reconnect", { type: "error" });
    });
  };

  const toggleNotice = async (on: boolean) => {
    useWifixStore.getState().setSignInNoticeEnabled(on);
    await wifixEngine?.setNotices?.(on);
    if (on && !(await requestNotificationPermissions())) Toast.show("Allow notifications for Bunkialo in Android settings", { type: "error" });
  };

  const connection = status && getConnection(status);
  const pending = doing === "auto" || (!doing && !connection) ? "check" : doing;
  const busy = pending !== null;
  const action = connection?.action ?? "check";
  const connected = action === "logout";
  const buttonInk = connected ? theme.dangerInk : "#241700";

  return (
    <Container>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        contentContainerClassName="px-5 pb-5 pt-3"
        showsVerticalScrollIndicator={false}
      >
        <View className="-ml-2 flex-row items-center gap-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => router.back()}
            className="h-[44px] w-[44px] items-center justify-center rounded-full active:opacity-60"
          >
            <Ionicons name="arrow-back" size={22} color={theme.text} />
          </Pressable>
          <Text accessibilityRole="header" className="text-[26px] font-bold" style={{ color: theme.text }}>
            WiFix
          </Text>
        </View>

        <View className="w-full max-w-[480px] grow justify-center self-center">
          <View className="items-center pb-9 pt-8">
            <WifixLogo busy={busy} tone={connection?.tone ?? "quiet"} />
            <Text
              accessibilityLiveRegion="polite"
              className="mt-5 text-center text-[20px] font-semibold"
              style={{ color: isDark ? Colors.gray[200] : theme.text }}
            >
              {pending ? actions[pending].busy : connection?.title}
            </Text>

            <View className="mt-5 min-h-[48px] justify-center">
              {!busy && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    if (action === "check") haptic("selection");
                    void act(action);
                  }}
                  className="min-h-[48px] flex-row items-center justify-center gap-2 rounded-full border px-7 py-3 active:opacity-75"
                  style={{
                    backgroundColor: connected ? theme.background : Colors.accent,
                    borderColor: connected ? theme.sheetBorder : isDark ? Colors.accent : "#C88608",
                  }}
                >
                  <Ionicons name={actions[action].icon} size={19} color={buttonInk} />
                  <Text className="shrink text-center text-[15px] font-semibold" style={{ color: buttonInk }}>
                    {actions[action].label}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>

          <SettingsGroup theme={theme}>
            <WifixReconnectRow
              icon="sync-outline"
              autoReconnectEnabled={autoReconnectEnabled}
              onToggleAutoReconnect={toggleReconnect}
              theme={theme}
            />
            <RowDivider theme={theme} />
            {wifixEngine?.setNotices && (
              <>
                <WifixNoticeRow on={signInNoticeEnabled} onToggle={(on) => void toggleNotice(on)} theme={theme} />
                <RowDivider theme={theme} />
              </>
            )}
            <SettingRow
              icon="pulse-outline"
              label="Connection logs"
              theme={theme}
              onPress={() => {
                void collectWifixLog();
                setShowLogs(true);
              }}
            />
          </SettingsGroup>
          <View className="mt-3 items-center">
            <ExternalLink href="https://itsmathew.github.io/WiFix/" asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Open the WiFix website"
                className="min-h-[44px] flex-row items-center justify-center gap-1.5 rounded-full px-4 active:opacity-60"
              >
                <Text className="text-[13px] font-medium" style={{ color: theme.textSecondary }}>
                  itsmathew.github.io/WiFix/
                </Text>
                <Ionicons name="open-outline" size={14} color={theme.textSecondary} />
              </Pressable>
            </ExternalLink>
          </View>
        </View>
      </ScrollView>
      <WifixLogModal visible={showLogs} onClose={() => setShowLogs(false)} />
    </Container>
  );
}
