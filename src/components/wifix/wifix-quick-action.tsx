import { scheduleDeferredTask } from "@/utils/scheduling";
import { StatusLine, StatusMark } from "@/components/dashboard/status-line";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { Colors } from "@/constants/theme";
import { getCredentials } from "@/services/auth/lms-auth";
import {
  checkConnectivity,
  getDefaultPortalBaseUrl,
  getPortalBaseUrl,
  isRecognizedCampusPortal,
  loginToCaptivePortal,
  logoutFromCaptivePortal,
  resolvePortalSelection,
  verifyPortalLogin,
} from "@/services/wifix";
import { useWifixStore } from "@/stores/wifix-store";
import type { WifixConnectionState, WifixConnectivityResult } from "@/types";
import { summarizeWifixFailure, wifixLogger } from "@/utils/wifix-logger";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, View } from "react-native";

interface WifixQuickActionProps {
  theme: typeof Colors.light;
}

type WifixAction = "startup" | "check" | "login" | "logout";
type WifixPhase = "checking" | "auto-login" | "login" | "verifying" | "logout" | null;

const getPhaseLabel = (phase: WifixPhase): string | null => {
  if (phase === "checking") return "Checking...";
  if (phase === "auto-login") return "Logging in...";
  if (phase === "login") return "Logging in...";
  if (phase === "verifying") return "Checking the internet...";
  if (phase === "logout") return "Logging out...";
  return null;
};

const getStatusLabel = (
  status: WifixConnectionState,
  campusPortalAvailable: boolean,
  message: string | null,
): string => {
  if (message) return message;
  if (status === "error") return "Could not connect";
  if (!campusPortalAvailable) return "Not on campus WiFi";
  if (status === "online") return "Connected";
  if (status === "captive") return "Login needed";
  return "Not connected";
};

const getStatusColor = (
  status: WifixConnectionState,
  campusPortalAvailable: boolean,
  theme: typeof Colors.light,
): string => {
  if (status === "error") return theme.dangerInk;
  if (!campusPortalAvailable) return theme.textSecondary;
  if (status === "online") return theme.goodInk;
  if (status === "captive") return theme.amberInk;
  if (status === "offline") return theme.dangerInk;
  return theme.textSecondary;
};

export function WifixQuickAction({ theme }: WifixQuickActionProps) {
  const isWeb = Platform.OS === "web";
  const {
    autoReconnectEnabled,
    portalBaseUrl: storedPortalBaseUrl,
    manualPortalUrl,
    portalSource,
    setPortalBaseUrl,
  } = useWifixStore();
  const [settingsReady, setSettingsReady] = useState(
    useWifixStore.persist.hasHydrated(),
  );
  const [status, setStatus] = useState<WifixConnectionState>("idle");
  const [campusPortalAvailable, setCampusPortalAvailable] = useState(false);
  const [portalUrl, setPortalUrl] = useState<string | null>(null);
  const [phase, setPhase] = useState<WifixPhase>("checking");
  const [message, setMessage] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const resolvedSelection = useMemo(
    () =>
      resolvePortalSelection({
        detectedPortalUrl: portalUrl,
        detectedPortalBaseUrl: getPortalBaseUrl(portalUrl),
        manualPortalUrl,
        portalSource,
      }),
    [manualPortalUrl, portalSource, portalUrl],
  );
  const selectedPortalBaseUrl =
    resolvedSelection.portalBaseUrl ??
    storedPortalBaseUrl ??
    getDefaultPortalBaseUrl();

  const syncPortalBaseUrl = useCallback(
    (nextBaseUrl: string | null) => {
      if (nextBaseUrl && nextBaseUrl !== useWifixStore.getState().portalBaseUrl) {
        setPortalBaseUrl(nextBaseUrl);
      }
    },
    [setPortalBaseUrl],
  );

  const applyConnectivity = useCallback((result: WifixConnectivityResult) => {
    setStatus(result.state);
    setPortalUrl(result.portalUrl);
    setCampusPortalAvailable(result.campusPortalAvailable);
  }, []);

  const runAction = useCallback(
    async (action: WifixAction) => {
      if (isWeb || inFlightRef.current) return;
      inFlightRef.current = true;
      setPhase("checking");
      setMessage(null);

      try {
        const connectivity = await checkConnectivity();
        applyConnectivity(connectivity);
        const selection = resolvePortalSelection({
          detectedPortalUrl: connectivity.portalUrl,
          detectedPortalBaseUrl: connectivity.portalBaseUrl,
          manualPortalUrl,
          portalSource,
        });
        syncPortalBaseUrl(
          selection.portalBaseUrl ?? connectivity.portalBaseUrl,
        );

        const shouldAutoLogin =
          action === "startup" &&
          autoReconnectEnabled &&
          isRecognizedCampusPortal(connectivity);
        if (action === "check" || (action === "startup" && !shouldAutoLogin)) {
          // The line already says what is wrong. The cause goes to the WiFix log.
          if (connectivity.message === "WiFi turned off") setMessage(connectivity.message);
          return;
        }

        if (action === "login" || shouldAutoLogin) {
          if (connectivity.state !== "captive" || !connectivity.campusPortalAvailable) {
            setMessage("Campus login portal was not detected");
            return;
          }
          setPhase(shouldAutoLogin ? "auto-login" : "login");
          const credentials = await getCredentials();
          if (!credentials) {
            setMessage("Sign in to Bunkialo to save WiFi credentials");
            return;
          }

          const loginResult = await loginToCaptivePortal({
            username: credentials.username,
            password: credentials.password,
            portalUrl: selection.portalUrl,
            portalBaseUrl:
              selection.portalBaseUrl ?? storedPortalBaseUrl,
          });
          syncPortalBaseUrl(loginResult.portalBaseUrl);
          if (!loginResult.success) {
            setStatus("captive");
            setMessage(loginResult.statusCode === null ? "Could not reach the campus login page" : "Campus WiFi did not accept the login");
            wifixLogger.error(`Home WiFix login failed: ${loginResult.message}`);
            return;
          }

          setPhase("verifying");
          const verification = await verifyPortalLogin();
          applyConnectivity(verification);
          if (verification.state === "online") {
            Toast.show("Logged in to campus WiFi", {
              type: "success",
              position: "top",
            });
          } else {
            setMessage("Logged in, but the internet is not ready yet");
            wifixLogger.error("Home WiFix login was not verified by connectivity check");
          }
          return;
        }

        if (
          connectivity.state !== "online" ||
          !connectivity.campusPortalAvailable
        ) {
          setMessage("Campus WiFi is not connected");
          return;
        }

        setPhase("logout");
        const logoutResult = await logoutFromCaptivePortal({
          portalUrl: selection.portalUrl,
          portalBaseUrl:
            selection.portalBaseUrl ?? storedPortalBaseUrl,
        });
        syncPortalBaseUrl(logoutResult.portalBaseUrl);
        if (!logoutResult.success) {
          setMessage("Could not log out of campus WiFi");
          wifixLogger.error(`Home WiFix logout failed: ${logoutResult.message}`);
          return;
        }

        setStatus("captive");
        setCampusPortalAvailable(true);
        Toast.show("Logged out of campus WiFi", {
          type: "success",
          position: "top",
        });
      } catch (error) {
        const failure = summarizeWifixFailure(error);
        setStatus("error");
        setMessage(null);
        wifixLogger.error(
          `Home WiFix error: ${failure.title} | ${failure.detail} | Details: ${failure.rawMessage}`,
        );
      } finally {
        setPhase(null);
        inFlightRef.current = false;
      }
    },
    [
      applyConnectivity,
      autoReconnectEnabled,
      isWeb,
      manualPortalUrl,
      portalSource,
      storedPortalBaseUrl,
      syncPortalBaseUrl,
    ],
  );

  const runActionRef = useRef(runAction);
  runActionRef.current = runAction;

  useEffect(() => {
    if (settingsReady) return;
    if (useWifixStore.persist.hasHydrated()) {
      setSettingsReady(true);
      return;
    }
    return useWifixStore.persist.onFinishHydration(() => setSettingsReady(true));
  }, [settingsReady]);

  useEffect(() => {
    if (isWeb || !settingsReady) return;
    const task = scheduleDeferredTask(() => {
      void runActionRef.current("startup");
    });
    return () => task.cancel();
  }, [isWeb, settingsReady]);

  if (isWeb) return null;

  const isCampusPortal = selectedPortalBaseUrl.includes(
    "auth.iiitkottayam.ac.in",
  );
  const canShowLogout = Boolean(
    isCampusPortal && campusPortalAvailable && status === "online",
  );
  const canShowLogin = campusPortalAvailable && status === "captive";
  const action: WifixAction = canShowLogout
    ? "logout"
    : canShowLogin
      ? "login"
      : "check";
  const actionLabel = canShowLogout
    ? "Log out"
    : canShowLogin
      ? "Log in"
      : status === "offline" || status === "error"
        ? "Retry"
        : null;
  const color = phase ? theme.textSecondary : getStatusColor(status, campusPortalAvailable, theme);

  return (
    <View className="-mt-1.5 mb-5">
      <StatusLine
        mark={<StatusMark icon="wifi" color={color} />} title="Campus WiFi" opens="WiFix"
        detail={getPhaseLabel(phase) ?? getStatusLabel(status, campusPortalAvailable, message)} busy={phase !== null}
        action={actionLabel ? { label: actionLabel, hint: `${actionLabel}, campus WiFi`, quiet: action !== "login", onPress: () => void runAction(action) } : null}
        onPress={() => router.push("/wifix")}
      />
    </View>
  );
}
