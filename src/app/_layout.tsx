import { useFacultyPhotoCaching } from "@/hooks/use-faculty-photo";
import "react-native-reanimated";
import "../global.css";
import "@/web-styles";
import "@/background";

import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useAuthStore } from "@/stores/auth-store";
import { rememberSignedIn } from "@/utils/app-shell";
import { useDashboardStore } from "@/stores/dashboard-store";
import { ToastProviderWithViewport } from "@/components/shared/ui/molecules/toast";
import { Portal, PortalProvider } from "@/components/ui/portal";
import Ionicons from "@expo/vector-icons/Ionicons";
import { isRunningInExpoGo } from "expo";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
  Stack,
  router,
  useGlobalSearchParams,
  usePathname,
} from "expo-router";
import { StatusBar } from "expo-status-bar";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Text } from "@/components/ui/text";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { DESKTOP_PAIRING_ROUTE } from "@/services/desktop-pairing";
import { useTimetableAccount } from "@/hooks/use-timetable-account";
import { useHomeWidgets } from "@/hooks/use-home-widgets";
import { useAutopilotSync } from "@/hooks/use-autopilot";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { useNotificationTaps } from "@/hooks/use-notification-taps";
import { useAssignmentShareIntent } from "@/hooks/use-assignment-share-intent";
import { useAssignmentShareStore } from "@/stores/assignment-share-store";
import { SHARED_ASSIGNMENT_ROUTE } from "@/utils/assignment-share";
import { FRIENDS_ROUTE } from "@/utils/free-together";
import { isAssistantReturn, isAssistantRoute } from "@/utils/assistant-routes";
import { scheduleIdleTask } from "@/utils/scheduling";

const AttendanceSetupSheet = lazy(() =>
  import("@/components/auth/attendance-setup-sheet").then((mod) => ({
    default: mod.AttendanceSetupSheet,
  })),
);
const CalendarNotificationController = lazy(() =>
  import("@/components/sync/calendar-notification-controller").then((mod) => ({
    default: mod.CalendarNotificationController,
  })),
);
const AppSyncController = lazy(() =>
  import("@/components/sync/app-sync-controller").then((mod) => ({
    default: mod.AppSyncController,
  })),
);
const PwaInstallPrompt = lazy(() =>
  import("@/components/pwa/pwa-install-prompt").then((mod) => ({
    default: mod.PwaInstallPrompt,
  })),
);

SplashScreen.preventAutoHideAsync().catch(() => undefined);

// Custom dark theme with black background
const CustomDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: Colors.black,
    card: Colors.gray[900],
    border: Colors.gray[800],
  },
};

const CustomLightTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: Colors.white,
    card: Colors.white,
    border: Colors.gray[200],
  },
};

export default function RootLayout() {
  useFacultyPhotoCaching();
  useAssignmentShareIntent();
  useTimetableAccount();
  useHomeWidgets();
  useLiveUpdates();
  useAutopilotSync();
  const colorScheme = useColorScheme();
  const { isLoggedIn, isCheckingAuth, isOffline, checkAuth } = useAuthStore();
  const dashboardHydrated = useDashboardStore((state) => state.hasHydrated);
  useNotificationTaps(isLoggedIn && !isCheckingAuth);
  const hasSharedFiles = useAssignmentShareStore(
    (state) => state.files.length > 0,
  );
  const { d: friendLink } = useGlobalSearchParams<{ d?: string }>();
  const pathname = usePathname();
  const params = useGlobalSearchParams<{ returnTo?: string }>();
  const isDark = colorScheme === "dark";
  const insets = useSafeAreaInsets();
  const hasNativeEmbeddedIonicons =
    process.env.EXPO_OS === "android" && !isRunningInExpoGo();
  const [fontsLoaded, fontError] = useFonts(
    hasNativeEmbeddedIonicons ? {} : { ...Ionicons.font },
  );
  const [deferredReady, setDeferredReady] = useState(false);
  const splashHiddenRef = useRef(false);
  const fontsReady =
    hasNativeEmbeddedIonicons || fontsLoaded || Boolean(fontError);
  const appHydrated = dashboardHydrated;

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    const cancel = scheduleIdleTask(
      () => setDeferredReady(true),
      { timeoutMs: 800, fallbackDelayMs: 120 },
    );
    return cancel;
  }, []);

  useEffect(() => {
    if (
      process.env.EXPO_OS !== "web" ||
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    void navigator.serviceWorker.register("/service-worker.js").catch(() => {
      // The app remains usable if the PWA worker is unavailable.
    });
  }, []);

  useEffect(() => {
    if (!isCheckingAuth) void rememberSignedIn(isLoggedIn).catch(() => undefined);
  }, [isCheckingAuth, isLoggedIn]);

  useEffect(() => {
    if (!isCheckingAuth) {
      const returnTo =
        hasSharedFiles || params.returnTo === SHARED_ASSIGNMENT_ROUTE
          ? SHARED_ASSIGNMENT_ROUTE
          : params.returnTo === DESKTOP_PAIRING_ROUTE
            ? DESKTOP_PAIRING_ROUTE
            : params.returnTo === "/mess" || params.returnTo === "/timetable" ||
                params.returnTo?.startsWith(`${FRIENDS_ROUTE}?d=`)
              ? params.returnTo
              : "/(tabs)";
      const publicPath =
        pathname === "/login" ||
        pathname === DESKTOP_PAIRING_ROUTE ||
        // A friend's link explains itself before asking anyone to sign in.
        (pathname === FRIENDS_ROUTE && Boolean(friendLink));
      if (isLoggedIn && pathname === "/login") {
        // The router decodes queries twice, which would break the assistant's request, so the browser takes it back.
        const asked = process.env.EXPO_OS === "web" ? new URLSearchParams(window.location.search).get("returnTo") : null;
        if (asked && isAssistantReturn(asked)) window.location.replace(asked);
        else router.replace(returnTo as never);
      } else if (!isLoggedIn && !publicPath) {
        // An assistant's request is in the query, so it has to survive the sign-in.
        const query = isAssistantRoute(pathname) && process.env.EXPO_OS === "web" ? window.location.search : "";
        router.replace(`/login?returnTo=${encodeURIComponent(pathname + query)}`);
      } else if (!isLoggedIn && pathname === DESKTOP_PAIRING_ROUTE) {
        router.replace(
          `/login?returnTo=${encodeURIComponent(DESKTOP_PAIRING_ROUTE)}`,
        );
      }
    }
  }, [friendLink, hasSharedFiles, isCheckingAuth, isLoggedIn, params.returnTo, pathname]);

  useEffect(() => {
    if (!fontsReady || isCheckingAuth || !appHydrated) return;
    if (splashHiddenRef.current) return;
    splashHiddenRef.current = true;
    SplashScreen.hideAsync().catch(() => undefined);
  }, [appHydrated, fontsReady, isCheckingAuth]);

  useEffect(() => {
    if (!fontsReady || isCheckingAuth) return;
    const timeoutId = setTimeout(() => {
      if (splashHiddenRef.current) return;
      splashHiddenRef.current = true;
      SplashScreen.hideAsync().catch(() => undefined);
    }, 1200);

    return () => clearTimeout(timeoutId);
  }, [fontsReady, isCheckingAuth]);

  if (isCheckingAuth) {
    return (
      <View
        className="flex-1 items-center justify-center"
        style={{ backgroundColor: isDark ? Colors.black : Colors.white }}
      >
        <ActivityIndicator
          size="large"
          color={isDark ? Colors.white : Colors.black}
        />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <ToastProviderWithViewport>
          <PortalProvider>
            <ThemeProvider value={isDark ? CustomDarkTheme : CustomLightTheme}>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="login" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="course/[courseid]" />
                <Stack.Screen name="course/[courseid]/assignment/[assignmentid]" />
                <Stack.Screen name="faculty/[id]" />
                <Stack.Screen name="settings" />
                <Stack.Screen name="pair/desktop" />
                <Stack.Screen name="connect" />
                <Stack.Screen name="approve/[id]" />
                <Stack.Screen name="share-assignment" />
                <Stack.Screen name="scan" options={{ animation: "fade", gestureEnabled: false }} />
                <Stack.Screen
                  name="(fab-group)/gpa"
                  options={{
                    presentation: "modal",
                    animation: "slide_from_bottom",
                    gestureEnabled: true,
                    fullScreenGestureEnabled: true,
                  }}
                />
                <Stack.Screen
                  name="(fab-group)/acad-cal"
                  options={{
                    presentation: "modal",
                    animation: "slide_from_bottom",
                    gestureEnabled: true,
                    fullScreenGestureEnabled: true,
                  }}
                />
                <Stack.Screen
                  name="(fab-group)/campus-map"
                  options={{
                    presentation: "modal",
                    animation: "slide_from_bottom",
                    // Dragging moves the map, so it must not dismiss the screen.
                    gestureEnabled: false,
                  }}
                />
                <Stack.Screen
                  name="(fab-group)/more"
                  options={{
                    presentation: "modal",
                    animation: "slide_from_bottom",
                    gestureEnabled: true,
                    fullScreenGestureEnabled: true,
                  }}
                />
                <Stack.Screen
                  name="(fab-group)/friends"
                  options={{
                    presentation: "modal",
                    animation: "slide_from_bottom",
                    gestureEnabled: true,
                    fullScreenGestureEnabled: true,
                  }}
                />
                <Stack.Screen
                  name="(fab-group)/rewind"
                  options={{
                    presentation: "modal",
                    animation: "slide_from_bottom",
                    gestureEnabled: true,
                    fullScreenGestureEnabled: true,
                  }}
                />
                <Stack.Screen
                  name="(fab-group)/course-feedback"
                  options={{
                    presentation: "modal",
                    animation: "slide_from_bottom",
                    gestureEnabled: true,
                    fullScreenGestureEnabled: true,
                  }}
                />
                <Stack.Screen
                  name="(fab-group)/wifix"
                  options={{
                    presentation: "modal",
                    animation: "fade",
                    gestureEnabled: true,
                    fullScreenGestureEnabled: true,
                  }}
                />
              </Stack>
              <StatusBar style={isDark ? "light" : "dark"} />
            </ThemeProvider>
            <Portal>
              {isOffline && isLoggedIn && (
                <View
                  className="absolute self-center flex-row items-center gap-1.5 rounded-full border px-3 py-1.5 shadow-sm"
                  style={{
                    top: insets.top + 10,
                    backgroundColor: isDark
                      ? Colors.gray[900]
                      : Colors.gray[100],
                    borderColor: Colors.status.warning,
                  }}
                >
                  <Ionicons
                    name="cloud-offline-outline"
                    size={14}
                    color={Colors.status.warning}
                  />
                  <Text
                    className="text-[12px] font-semibold tracking-[0.2px]"
                    style={{
                      color: isDark ? Colors.gray[100] : Colors.gray[800],
                    }}
                  >
                    Offline - showing cached data
                  </Text>
                </View>
              )}
            </Portal>
            {deferredReady ? (
              <Suspense fallback={null}>
                {isLoggedIn &&
                pathname !== "/login" &&
                pathname !== DESKTOP_PAIRING_ROUTE ? (
                  <AttendanceSetupSheet enabled />
                ) : null}
                <AppSyncController />
                <CalendarNotificationController />
                {process.env.EXPO_OS === "web" ? (
                  <PwaInstallPrompt isLoggedIn={isLoggedIn} />
                ) : null}
              </Suspense>
            ) : null}
          </PortalProvider>
        </ToastProviderWithViewport>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
