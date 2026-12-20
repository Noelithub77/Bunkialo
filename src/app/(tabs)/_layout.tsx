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

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const hasDashboardHydrated = useDashboardStore((state) => state.hasHydrated);
  const isDashboardLoading = useDashboardStore((state) => state.isLoading);
  const lastDashboardSyncTime = useDashboardStore((state) => state.lastSyncTime);
  const dashboardError = useDashboardStore((state) => state.error);
  const upcomingEventsCount = useDashboardStore(
    (state) => state.upcomingEvents.length,
  );
  const overdueEventsCount = useDashboardStore(
    (state) => state.overdueEvents.length,
  );
  const isHorizontalContentGestureActive = useGestureUiStore(
    (state) => state.isHorizontalContentGestureActive,
  );
  const [lazyPreloadDistance, setLazyPreloadDistance] = useState(0);
  const hasStartedTabWarmup = useRef(false);
  const isSwipingRef = useRef(false);
  const swipeEndedAtRef = useRef(0);
  const primaryIdleCancelRef = useRef<(() => void) | null>(null);
  const primaryTimeoutIdRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const insets = useSafeAreaInsets();
  const tabLabelStyle = { fontSize: 12, lineHeight: 16 };
  const iconSize = 22;
  const tabBarContentHeight = iconSize + tabLabelStyle.lineHeight + 8;
  const tabBarHeight = tabBarContentHeight + insets.bottom;

  const cancelWarmupTimersAndTasks = () => {
    primaryIdleCancelRef.current?.();
    primaryIdleCancelRef.current = null;

    if (primaryTimeoutIdRef.current) {
      clearTimeout(primaryTimeoutIdRef.current);
      primaryTimeoutIdRef.current = null;
    }
  };

  useEffect(() => {
    return () => cancelWarmupTimersAndTasks();
  }, []);

  useEffect(() => {
    const hasDashboardContent = upcomingEventsCount + overdueEventsCount > 0;
    const hasDashboardSettled =
      hasDashboardHydrated &&
      !isDashboardLoading &&
      (lastDashboardSyncTime !== null || hasDashboardContent || !!dashboardError);

    if (!hasDashboardSettled) return;
    if (hasStartedTabWarmup.current) return;
    hasStartedTabWarmup.current = true;

    // Warm only adjacent tabs (timetable, mess) for smooth swipes without eagerly
    // mounting distant tabs (faculty, attendance) during cold startup.
    primaryIdleCancelRef.current = scheduleIdleTask(() => {
      primaryTimeoutIdRef.current = setTimeout(() => {
        startTransition(() => {
          setLazyPreloadDistance(1);
        });
        void Promise.allSettled(
          PRIMARY_TAB_WARMUP_PRELOADERS.map((preloadRoute) => preloadRoute()),
        );
      }, 350);
    }, { timeoutMs: 500 });
  }, [
    dashboardError,
    hasDashboardHydrated,
    isDashboardLoading,
    lastDashboardSyncTime,
    overdueEventsCount,
    upcomingEventsCount,
  ]);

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
        lazy: true,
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
