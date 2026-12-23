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
import { haptic } from "@/utils/haptics";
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
import { Image } from "expo-image";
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

type ActionResult = ReturnType<typeof getConnectionStatus> & { feedback?: "success" | "error" };

async function performAction(action: keyof typeof actions): Promise<ActionResult> {
  try {
    // Recheck before sign-in or sign-out in case the network changed.
    const current = connectionFor(await checkConnectivity());
    if (action === "check" || current.status.action !== action) return current.status;

    if (action === "logout") {
      const result = await logoutFromCaptivePortal(current.portal);
      if (!result.success) {
        Toast.show("Couldn’t sign out. Try again.", { type: "error" });
        return { ...current.status, feedback: "error" };
      }
      const updated = connectionFor(await checkConnectivity());
      Toast.show("Signed out of campus Wi-Fi", { type: "success" });
      // Android can report the old session briefly after a successful logout.
      const status = updated.status.action === "logout"
        ? getConnectionStatus("captive", true, null)
        : updated.status;
      return { ...status, feedback: "success" };
    }

    const credentials = await getCredentials();
    if (!credentials) {
      return { ...getConnectionStatus("error", false, "Sign in to Bunkialo first."), feedback: "error" };
    }
    const login = await loginToCaptivePortal({
      ...current.portal,
      username: credentials.username,
      password: credentials.password,
    });
    if (!login.success) {
      return { ...current.status, title: "Sign-in failed", feedback: "error" };
    }
    const status = connectionFor(await checkConnectivity()).status;
    return { ...status, feedback: status.action === "logout" ? "success" : "error" };
  } catch (error) {
    const failure = summarizeWifixFailure(error);
    wifixLogger.error(`WiFix screen: ${failure.title} | ${failure.rawMessage}`);
    return { ...getConnectionStatus("error", false, null), feedback: action === "check" ? undefined : "error" };
  }
}

function WifixLogo({ color }: { color: string }) {
  return (
    <View
      className="h-[160px] w-[160px] items-center justify-center rounded-full border"
      style={{ borderColor: color + "24", backgroundColor: color + "06" }}
    >
      <View
        className="h-[136px] w-[136px] items-center justify-center rounded-full border"
        style={{ borderColor: color + "55", backgroundColor: Colors.black }}
      >
        <Image
          source={require("../../assets/icons/wifix.png")}
          style={{ width: 132, height: 132, borderRadius: 66 }}
          contentFit="contain"
          accessibilityIgnoresInvertColors
          accessible={false}
        />
      </View>
    </View>
  );
}

export default function WifixScreen({ signIn = false }: { signIn?: boolean }) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const autoReconnectEnabled = useWifixStore((state) => state.autoReconnectEnabled);
  const [showLogs, setShowLogs] = useState(false);
  const [status, setStatus] = useState(() => getConnectionStatus("idle", false, null));
  const [pending, setPending] = useState<keyof typeof actions | null>(signIn ? "login" : "check");
  const inFlight = useRef<ReturnType<typeof performAction> | null>(null);

  useEffect(() => {
    if (!pending) return;
    let active = true;
    inFlight.current ??= performAction(pending);
    void inFlight.current.then((result) => {
      if (!active) return;
      inFlight.current = null;
      if (result.feedback) haptic(result.feedback);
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
            <WifixLogo color={signalColor} />
            <Text
              accessibilityLiveRegion="polite"
              className="mt-5 text-center text-[20px] font-semibold"
              style={{ color: isDark ? Colors.gray[200] : theme.text }}
            >
              {pending ? actions[pending].busy : status.title}
            </Text>

            <View className="mt-5 min-h-[48px] justify-center">
              {busy ? (
                <ActivityIndicator size="small" color={signalColor} />
              ) : action && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    if (action === "check") haptic("selection");
                    setPending(action);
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
            <SettingRow
              icon="pulse-outline"
              label="Connection logs"
              theme={theme}
              onPress={() => setShowLogs(true)}
            />
          </SettingsGroup>
          <View className="mt-3 items-center">
            <ExternalLink href="https://wifix.iiitk.in/" asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Open wifix.iiitk.in"
                className="min-h-[44px] flex-row items-center justify-center gap-1.5 rounded-full px-4 active:opacity-60"
              >
                <Text className="text-[13px] font-medium" style={{ color: theme.textSecondary }}>
                  wifix.iiitk.in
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
