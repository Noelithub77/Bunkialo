import { syncWifixBackgroundTask } from "@/background/wifix-background";
import { RowDivider, SettingRow, SettingsGroup } from "@/components/settings/setting-row";
import { WifixReconnectRow } from "@/components/settings/wifix-settings-section";
import { ExternalLink } from "@/components/shared/external-link";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { Container } from "@/components/ui/container";
import { WifixLogModal } from "@/components/wifix";
import { getConnectionStatus } from "@/components/wifix/connection-status";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { getCredentials } from "@/services/auth/lms-auth";
import {
  checkConnectivity,
  getDefaultPortalBaseUrl,
  isCampusPortalUrl,
  loginToCaptivePortal,
  logoutFromCaptivePortal,
  resolvePortalSelection,
} from "@/services/wifix";
import { useWifixStore } from "@/stores/wifix-store";
import type { WifixConnectivityResult } from "@/types";
import { summarizeWifixFailure, wifixLogger } from "@/utils/wifix-logger";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

const actions = {
  check: { label: "Check again", icon: "refresh-outline", busy: "Checking Wi-Fi…" },
  login: { label: "Sign in", icon: "log-in-outline", busy: "Signing in…" },
  logout: { label: "Sign out", icon: "log-out-outline", busy: "Signing out…" },
} as const;

function connectionFor(result: WifixConnectivityResult) {
  const settings = useWifixStore.getState();
  const selection = resolvePortalSelection({
    detectedPortalUrl: result.portalUrl,
    detectedPortalBaseUrl: result.portalBaseUrl,
    manualPortalUrl: settings.manualPortalUrl,
    portalSource: settings.portalSource,
  });
  const portalBaseUrl = selection.portalBaseUrl ?? settings.portalBaseUrl ?? getDefaultPortalBaseUrl();
  const campus = result.campusPortalAvailable && isCampusPortalUrl(portalBaseUrl);
  if (campus && portalBaseUrl !== settings.portalBaseUrl) {
    settings.setPortalBaseUrl(portalBaseUrl);
  }

  return {
    status: getConnectionStatus(result.state, campus, result.message),
    portal: { portalUrl: selection.portalUrl, portalBaseUrl },
  };
}

async function performAction(action: keyof typeof actions) {
  try {
    // Recheck before sign-in or sign-out in case the network changed.
    const current = connectionFor(await checkConnectivity());
    if (action === "check" || current.status.action !== action) return current.status;

    if (action === "logout") {
      const result = await logoutFromCaptivePortal(current.portal);
      if (!result.success) {
        Toast.show("Couldn’t sign out. Try again.", { type: "error" });
        return current.status;
      }
      const updated = connectionFor(await checkConnectivity());
      Toast.show("Signed out of campus Wi-Fi", { type: "success" });
      // Android can report the old session briefly after a successful logout.
      return updated.status.action === "logout"
        ? getConnectionStatus("captive", true, null)
        : updated.status;
    }

    const credentials = await getCredentials();
    if (!credentials) return getConnectionStatus("error", false, "Sign in to Bunkialo first.");
    const login = await loginToCaptivePortal({
      ...current.portal,
      username: credentials.username,
      password: credentials.password,
    });
    if (!login.success) {
      return { ...current.status, detail: "Sign-in failed. Try again or check the logs." };
    }
    const verified = connectionFor(await checkConnectivity());
    if (verified.status.action === "logout") {
      Toast.show("Connected to campus Wi-Fi", { type: "success" });
    }
    return verified.status;
  } catch (error) {
    const failure = summarizeWifixFailure(error);
    wifixLogger.error(`WiFix screen: ${failure.title} | ${failure.rawMessage}`);
    return getConnectionStatus("error", false, null);
  }
}

function Signal({ color, busy }: { color: string; busy: boolean }) {
  return (
    <View
      className="h-[160px] w-[160px] items-center justify-center rounded-full border"
      style={{ borderColor: color + "1A", backgroundColor: color + "04" }}
    >
      <View
        className="h-[124px] w-[124px] items-center justify-center rounded-full border"
        style={{ borderColor: color + "2B", backgroundColor: color + "06" }}
      >
        <View
          className="h-[88px] w-[88px] items-center justify-center overflow-hidden rounded-full border"
          style={{ borderColor: color + "66" }}
        >
          <LinearGradient
            colors={[color + "30", color + "04"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={{ position: "absolute", inset: 0 }}
          />
          {busy ? <ActivityIndicator size="large" color={color} /> : (
            <Ionicons name="wifi" size={44} color={color} />
          )}
        </View>
      </View>
    </View>
  );
}

export default function WifixScreen() {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const autoReconnectEnabled = useWifixStore((state) => state.autoReconnectEnabled);
  const [showLogs, setShowLogs] = useState(false);
  const [status, setStatus] = useState(() => getConnectionStatus("idle", false, null));
  const [pending, setPending] = useState<keyof typeof actions | null>("check");
  const inFlight = useRef<ReturnType<typeof performAction> | null>(null);

  useEffect(() => {
    if (!pending) return;
    let active = true;
    inFlight.current ??= performAction(pending);
    void inFlight.current.then((result) => {
      if (!active) return;
      inFlight.current = null;
      setStatus(result);
      setPending(null);
    });
    return () => { active = false; };
  }, [pending]);

  const toggleReconnect = (enabled: boolean) => {
    useWifixStore.getState().setAutoReconnectEnabled(enabled);
    void syncWifixBackgroundTask().catch(() => {
      Toast.show("Couldn’t update background reconnect", { type: "error" });
    });
  };

  const busy = pending !== null;
  const action = status.action;
  const connected = action === "logout";
  const buttonInk = connected ? theme.dangerInk : "#241700";
  const signalColor = !busy && connected
    ? isDark ? Colors.status.success : "#167449"
    : theme.amberInk;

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
            <Signal color={signalColor} busy={busy} />
            <View accessibilityLiveRegion="polite" className="mt-5 items-center gap-1.5">
              <Text className="text-center text-[22px] font-semibold" style={{ color: isDark ? Colors.gray[200] : theme.text }}>
                {pending ? actions[pending].busy : status.title}
              </Text>
              <Text className="min-h-5 text-center text-sm leading-5" style={{ color: theme.textSecondary }}>
                {busy ? "" : status.detail}
              </Text>
            </View>

            <View className="mt-5 min-h-[48px]">
              {!busy && action && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setPending(action)}
                  className="min-h-[48px] flex-row items-center justify-center gap-2 rounded-full border px-7 py-3 active:opacity-75"
                  style={{
                    backgroundColor: connected ? theme.background : Colors.yellow,
                    borderColor: connected ? theme.sheetBorder : isDark ? "#FFE398" : "#C88608",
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
            <SettingRow
              icon="pulse-outline"
              label="Connection logs"
              theme={theme}
              onPress={() => setShowLogs(true)}
            />
          </SettingsGroup>
          <ExternalLink
            href="https://wifix.iiitk.in/"
            className="mt-2 self-center px-3 py-3 text-[13px]"
            style={{ color: theme.textSecondary }}
          >
            wifix.iiitk.in <Ionicons name="open-outline" size={13} color={theme.textSecondary} />
          </ExternalLink>
        </View>
      </ScrollView>
      <WifixLogModal visible={showLogs} onClose={() => setShowLogs(false)} />
    </Container>
  );
}
