import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useDashboardStore } from "@/stores/dashboard-store";
import { useGestureUiStore } from "@/stores/gesture-ui-store";
import { scheduleIdleTask } from "@/utils/scheduling";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialBottomTabs from "expo-router/js-top-tabs";
import { startTransition, useEffect, useRef, useState } from "react";
import * as Haptics from "expo-haptics";
import { ActivityIndicator, Platform, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const unstable_settings = { anchor: "index" };
const SWIPE_LAND_WINDOW_MS = 700;
const PRIMARY_TAB_WARMUP_PRELOADERS = [
  () => import("./timetable"),
  () => import("./mess"),
];
const SECONDARY_TAB_WARMUP_PRELOADERS = [
  () => import("./faculty"),
  () => import("./attendance"),
];

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const hasDashboardHydrated = useDashboardStore((state) => state.hasHydrated);
  const isHorizontalContentGestureActive = useGestureUiStore(
    (state) => state.isHorizontalContentGestureActive,
  );
  const [lazyEnabled, setLazyEnabled] = useState(true);
  const [lazyPreloadDistance, setLazyPreloadDistance] = useState(0);
  const hasStartedTabWarmup = useRef(false);
  const isSwipingRef = useRef(false);
  const swipeEndedAtRef = useRef(0);
  const insets = useSafeAreaInsets();
  const tabLabelStyle = { fontSize: 12, lineHeight: 16 };
  const iconSize = 22;
  const tabBarContentHeight = iconSize + tabLabelStyle.lineHeight + 8;
  const tabBarHeight = tabBarContentHeight + insets.bottom;

  useEffect(() => {
    if (!hasDashboardHydrated || hasStartedTabWarmup.current) return;
    hasStartedTabWarmup.current = true;

    let cancelled = false;
    let raf1: number | null = null;
    let raf2: number | null = null;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const idleCancels = new Set<() => void>();

    const runWhenIdleAndStill = (
      delayMs: number,
      timeoutMs: number,
      fn: () => void,
    ) => {
      const schedule = (waitMs: number) => {
        const timer = setTimeout(() => {
          timers.delete(timer);
          if (cancelled) return;
          if (
            isSwipingRef.current ||
            useGestureUiStore.getState().isTabSwipeActive
          ) {
            schedule(200);
            return;
          }
          const cancelIdle = scheduleIdleTask(
            () => {
              idleCancels.delete(cancelIdle);
              if (cancelled) return;
              if (
                isSwipingRef.current ||
                useGestureUiStore.getState().isTabSwipeActive
              ) {
                schedule(200);
                return;
              }
              fn();
            },
            { timeoutMs, fallbackDelayMs: 32 },
          );
          idleCancels.add(cancelIdle);
        }, waitMs);
        timers.add(timer);
      };
      schedule(delayMs);
    };

    // Wait for Dashboard's first frame to commit and paint before preloading
    // other tabs in staggered, non-blocking transitions so tab transitions
    // never flash a black placeholder screen.
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        if (cancelled) return;

        // Stage 1: preload adjacent tabs (Timetable, Mess).
        runWhenIdleAndStill(120, 300, () => {
          void Promise.allSettled(
            PRIMARY_TAB_WARMUP_PRELOADERS.map((preloadRoute) => preloadRoute()),
          ).then(() => {
            if (cancelled) return;
            startTransition(() => {
              setLazyPreloadDistance(1);
            });

            // Stage 2: preload outer tabs (Faculty, Bunks).
            runWhenIdleAndStill(320, 450, () => {
              void Promise.allSettled(
                SECONDARY_TAB_WARMUP_PRELOADERS.map((preloadRoute) =>
                  preloadRoute(),
                ),
              ).then(() => {
                if (cancelled) return;
                startTransition(() => {
                  setLazyPreloadDistance(2);
                });

                // Stage 3: keep all 5 tabs permanently mounted so jumping from
                // any tab to any other tab is instantaneous with no black frame.
                runWhenIdleAndStill(260, 450, () => {
                  startTransition(() => {
                    setLazyPreloadDistance(4);
                    setLazyEnabled(false);
                  });
                });
              });
            });
          });
        });
      });
    });

    return () => {
      cancelled = true;
      if (raf1 !== null) cancelAnimationFrame(raf1);
      if (raf2 !== null) cancelAnimationFrame(raf2);
      timers.forEach((timer) => clearTimeout(timer));
      idleCancels.forEach((cancel) => cancel());
    };
  }, [hasDashboardHydrated]);

  return (
    <MaterialBottomTabs
      screenListeners={{
        tabPress: () => {
          if (Platform.OS !== "web") void Haptics.selectionAsync();
        },
        swipeStart: () => {
          isSwipingRef.current = true;
          useGestureUiStore.getState().setTabSwipeActive(true);
        },
        swipeEnd: () => {
          isSwipingRef.current = false;
          swipeEndedAtRef.current = Date.now();
          useGestureUiStore.getState().setTabSwipeActive(false);
        },
        // The pager settles after swipeEnd, so a focus shortly after a swipe is the swipe landing.
        focus: () => {
          const landedFromSwipe =
            isSwipingRef.current || Date.now() - swipeEndedAtRef.current < SWIPE_LAND_WINDOW_MS;
          if (!landedFromSwipe) return;
          swipeEndedAtRef.current = 0;
          if (Platform.OS !== "web") void Haptics.selectionAsync();
        },
      }}
      backBehavior="initialRoute"
      tabBarPosition="bottom"
      screenOptions={{
        tabBarActiveTintColor: theme.tabIconSelected,
        tabBarInactiveTintColor: theme.tabIconDefault,
        lazy: lazyEnabled,
        lazyPreloadDistance,
        sceneStyle: { backgroundColor: theme.background },
        lazyPlaceholder: () => (
          <View
            className="flex-1 items-center justify-center"
            style={{ backgroundColor: theme.background }}
          >
            <ActivityIndicator size="small" color={theme.textSecondary} />
          </View>
        ),
        tabBarAllowFontScaling: false,
        tabBarLabel: ({ color, children }) => (
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[tabLabelStyle, { color }]}
          >
            {children}
          </Text>
        ),
        tabBarItemStyle: { paddingVertical: 0, height: tabBarContentHeight },
        tabBarShowIcon: true,
        tabBarIndicatorStyle: { height: 0 },
        tabBarStyle: {
          backgroundColor: isDark ? Colors.black : Colors.white,
          borderTopColor: theme.border,
          height: tabBarHeight,
          paddingBottom: insets.bottom,
          paddingTop: 2,
        },
        swipeEnabled: !isHorizontalContentGestureActive,
      }}
    >
      {/* left side: faculty, timetable */}
      <MaterialBottomTabs.Screen
        name="faculty"
        options={{
          title: "Faculty",
          tabBarIcon: ({ color }) => (
            <Ionicons name="people-outline" size={iconSize} color={typeof color === "string" ? color : theme.text} />
          ),
        }}
      />
      <MaterialBottomTabs.Screen
        name="timetable"
        options={{
          title: "Timetable",
          tabBarIcon: ({ color }) => (
            <Ionicons name="time-outline" size={iconSize} color={typeof color === "string" ? color : theme.text} />
          ),
        }}
      />

      {/* center: dashboard */}
      <MaterialBottomTabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color }) => (
            <Ionicons name="grid-outline" size={iconSize} color={typeof color === "string" ? color : theme.text} />
          ),
        }}
      />

      {/* right side: mess, attendance */}
      <MaterialBottomTabs.Screen
        name="mess"
        options={{
          title: "Mess",
          tabBarIcon: ({ color }) => (
            <Ionicons name="restaurant-outline" size={iconSize} color={typeof color === "string" ? color : theme.text} />
          ),
        }}
      />
      <MaterialBottomTabs.Screen
        name="attendance"
        options={{
          title: "Bunks",
          tabBarIcon: ({ color }) => (
            <Ionicons name="calendar-outline" size={iconSize} color={typeof color === "string" ? color : theme.text} />
          ),
        }}
      />
    </MaterialBottomTabs>
  );
}
