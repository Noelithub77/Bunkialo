import { PullRefresh } from "@/components/ui/pull-refresh";
import { useDirectionalRefresh } from "@/hooks/use-directional-refresh";
import { getLauncherItems } from "@/components/dashboard/launcher-items";
import { FabMenu } from "@/components/shared/fab-menu";
import { EventCard } from "@/components/dashboard/event-card";
import { TimelineSection } from "@/components/dashboard/timeline-section";
import { UpNextSection } from "@/components/dashboard/up-next-section";
import { Container } from "@/components/ui/container";
import { WifixQuickAction } from "@/components/wifix/wifix-quick-action";
import { Colors } from "@/constants/theme";
import { POPUP_NOTICES } from "@/data/popups";
import { prepareRewindOpening } from "@/services/rewind-opening";
import { hasUnreadNotices } from "@/services/popup-queue";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { haptic } from "@/utils/haptics";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useAuthStore } from "@/stores/auth-store";
import { useDashboardStore } from "@/stores/dashboard-store";
import { useLmsResourcesStore } from "@/stores/lms-resources-store";
import { useAcademicCalendarFeedStore } from "@/stores/academic-calendar-feed-store";
import { usePopupStore } from "@/stores/popup-store";
import { useSettingsStore } from "@/stores/settings-store";
import { usePortalNotificationStore } from "@/stores/portal-notification-store";
import { scheduleDeferredTask, scheduleIdleTask } from "@/utils/scheduling";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { Text } from "@/components/ui/text";

const DevInfoModal = lazy(() =>
  import("@/components/modals/dev-info-modal").then((mod) => ({
    default: mod.DevInfoModal,
  })),
);
const NoticesModal = lazy(() =>
  import("@/components/dashboard/notices-modal").then((mod) => ({
    default: mod.NoticesModal,
  })),
);
const NoticePopup = lazy(() =>
  import("@/components/dashboard/popup/notice-popup").then((mod) => ({
    default: mod.NoticePopup,
  })),
);

/** Opening the web app again within this time shows what is there, without a request. */
const WEB_FRESH_MS = 5 * 60 * 1000;

const formatSyncTime = (timestamp: number | null): string => {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  const today = new Date();
  const isToday = date.toDateString() === today.toDateString();

  if (isToday) {
    const hours = date.getHours().toString().padStart(2, "0");
    const mins = date.getMinutes().toString().padStart(2, "0");
    return `${hours}:${mins}`;
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export default function DashboardScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const {
    upcomingEvents,
    overdueEvents,
    isLoading,
    lastSyncTime,
    fetchDashboard,
    hasHydrated,
  } = useDashboardStore();
  const fetchAttendance = useAttendanceStore((state) => state.fetchAttendance);
  const { isOffline, setOffline, username } = useAuthStore();
  const academicCalendarFeedHydrated = useAcademicCalendarFeedStore(
    (state) => state.hasHydrated,
  );
  const fetchAcademicCalendarEvents = useAcademicCalendarFeedStore(
    (state) => state.fetchGoogleEvents,
  );
  const { hasHydrated: resourcesHydrated, prefetchEnrolledCourseResources } =
    useLmsResourcesStore();
  const refreshIntervalMinutes = useSettingsStore(
    (state) => state.refreshIntervalMinutes,
  );
  const toggleTheme = useSettingsStore((state) => state.toggleTheme);
  const [isPulling, setIsPulling] = useState(false);
  const [showOverdue, setShowOverdue] = useState(false);
  const [showDevInfo, setShowDevInfo] = useState(false);
  const notificationBellRef = useRef<ComponentRef<typeof View> | null>(null);
  const [showNoticesModal, setShowNoticesModal] = useState(false);
  const [popupReady, setPopupReady] = useState(false);
  const [noticeTurn, setNoticeTurn] = useState(false);
  // Whether nothing covers the dashboard, so Rewind may open over it.
  const isClear = useRef(false);
  const hasUnseenPopups = usePopupStore(
    (state) => state.hasHydrated && hasUnreadNotices(POPUP_NOTICES, state),
  );
  const hasUnreadPortalNotices = usePortalNotificationStore((state) =>
    state.items.some((item) => !item.readAt),
  );
  const hasAutoRefreshed = useRef(false);
  const hasCompletedInitialRefresh = useRef(false);
  const hasDeferredResourcePrefetch = useRef(false);
  const isAttendanceRefreshQueued = useRef(false);
  const hasFetchedAcademicCalendar = useRef(false);

  useEffect(() => {
    const cancel = scheduleIdleTask(
      () => setPopupReady(true),
      { timeoutMs: 1200, fallbackDelayMs: 300 },
    );
    return cancel;
  }, []);

  useFocusEffect(
    useCallback(() => {
      isClear.current = !showDevInfo && !showNoticesModal;
      return () => { isClear.current = false; };
    }, [showDevInfo, showNoticesModal]),
  );

  // A new Rewind opens by itself once. Other popups wait for the next time the app opens.
  useEffect(() => {
    if (!popupReady) return;
    let active = true;
    void prepareRewindOpening(new Date()).catch(() => false).then((ready) => {
      if (!active) return;
      if (!ready) setNoticeTurn(true);
      else if (isClear.current) router.push("/rewind");
    });
    return () => { active = false; };
  }, [popupReady]);

  useEffect(() => {
    // In a browser the club events arrive with the sync.
    if (
      process.env.EXPO_OS === "web" ||
      !hasHydrated ||
      !academicCalendarFeedHydrated ||
      isOffline ||
      hasFetchedAcademicCalendar.current
    ) {
      return;
    }
    hasFetchedAcademicCalendar.current = true;

    // CalendarNotificationController reconciles reminders when googleEvents update.
    const task = scheduleDeferredTask(() => {
      void fetchAcademicCalendarEvents().catch((error: unknown) => {
        console.warn("Failed to refresh academic calendar events", error);
      });
    });

    return () => task.cancel();
  }, [
    academicCalendarFeedHydrated,
    fetchAcademicCalendarEvents,
    hasHydrated,
    isOffline,
  ]);

  const queueInvisibleAttendanceRefresh = useCallback(() => {
    // On the web one request brings everything.
    if (process.env.EXPO_OS === "web") return;
    if (isAttendanceRefreshQueued.current) return;
    isAttendanceRefreshQueued.current = true;

    const interactionTask = scheduleDeferredTask(() => {
      const cancelIdleTask = scheduleIdleTask(
        () => {
          void Promise.allSettled([
            fetchAttendance({ background: true }),
            import("@/services/attendance/portal-notification-sync").then(
              ({ syncPortalNotifications }) => syncPortalNotifications(),
            ),
          ]).finally(() => {
            isAttendanceRefreshQueued.current = false;
          });
        },
        { timeoutMs: 1500, fallbackDelayMs: 120 },
      );

      return cancelIdleTask;
    });

    return () => {
      interactionTask.cancel();
      isAttendanceRefreshQueued.current = false;
    };
  }, [fetchAttendance]);

  useEffect(() => {
    if (!hasHydrated || hasAutoRefreshed.current) return;
    if (isOffline && lastSyncTime === null) return;
    if (isOffline) return;
    hasAutoRefreshed.current = true;
    if (process.env.EXPO_OS === "web" && lastSyncTime !== null && Date.now() - lastSyncTime < WEB_FRESH_MS) {
      hasCompletedInitialRefresh.current = true;
      return;
    }

    const task = scheduleDeferredTask(() => {
      if (lastSyncTime === null) {
        void (async () => {
          const result = await fetchDashboard({ source: "foreground" });
          if (result.ok) {
            queueInvisibleAttendanceRefresh();
          }
          hasCompletedInitialRefresh.current = true;
        })();
      } else {
        void (async () => {
          const result = await fetchDashboard({
            silent: true,
            source: "foreground",
          });
          if (result.ok) {
            queueInvisibleAttendanceRefresh();
          }
          hasCompletedInitialRefresh.current = true;
        })();
      }
    });

    return () => task.cancel();
  }, [
    fetchDashboard,
    hasHydrated,
    isOffline,
    lastSyncTime,
    queueInvisibleAttendanceRefresh,
  ]);

  // Start background refresh for notifications
  useEffect(() => {
    if (hasHydrated) {
      const task = scheduleDeferredTask(() => {
        void import("@/utils/notifications").then(
          ({ initializeNotifications }) => initializeNotifications(),
        );
        if (process.env.EXPO_OS !== "web") {
          void import("@/background/dashboard-background").then(
            ({ startBackgroundRefresh }) => startBackgroundRefresh(),
          );
        }
      });
      return () => task.cancel();
    }
  }, [hasHydrated]);

  useEffect(() => {
    // In a browser each course is a request to our server, so its files load when the course is opened.
    if (process.env.EXPO_OS === "web" || !hasHydrated || !resourcesHydrated || isOffline) return;
    if (hasDeferredResourcePrefetch.current) return;
    hasDeferredResourcePrefetch.current = true;

    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const task = scheduleDeferredTask(() => {
      timeoutId = setTimeout(() => {
        void prefetchEnrolledCourseResources();
      }, 4500);
    });

    return () => {
      task.cancel();
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [
    hasHydrated,
    isOffline,
    prefetchEnrolledCourseResources,
    resourcesHydrated,
  ]);

  useEffect(() => {
    if (isOffline && lastSyncTime) {
      setOffline(false);
    }
  }, [isOffline, lastSyncTime, setOffline]);

  useFocusEffect(
    useCallback(() => {
      const staleAfterMs = Math.max(5, refreshIntervalMinutes) * 60 * 1000;
      const shouldRefreshOnFocus =
        hasCompletedInitialRefresh.current &&
        hasHydrated &&
        !isOffline &&
        lastSyncTime !== null &&
        Date.now() - lastSyncTime > staleAfterMs;

      let task: ReturnType<
        typeof scheduleDeferredTask
      > | null = null;

      if (shouldRefreshOnFocus) {
        task = scheduleDeferredTask(() => {
          void (async () => {
            const result = await fetchDashboard({
              silent: true,
              source: "foreground",
            });
            if (result.ok) {
              queueInvisibleAttendanceRefresh();
            }
          })();
        });
      }

      return () => {
        task?.cancel();
      };
    }, [
      fetchDashboard,
      hasHydrated,
      isOffline,
      lastSyncTime,
      queueInvisibleAttendanceRefresh,
      refreshIntervalMinutes,
    ]),
  );

  const handleRefresh = useCallback(() => {
    setIsPulling(true);
    void (async () => {
      const result = await fetchDashboard({ source: "foreground" });
      if (result.ok) {
        queueInvisibleAttendanceRefresh();
      }
    })().finally(() => setIsPulling(false));
  }, [fetchDashboard, queueInvisibleAttendanceRefresh]);

  const hasOverdue = overdueEvents.length > 0;
  const isEmpty = upcomingEvents.length === 0 && overdueEvents.length === 0;
  const isHydratingFromCache = !hasHydrated && isEmpty;

  const themeIconName = isDark ? "moon-outline" : "sunny-outline";
  const launcherItems = getLauncherItems(username);

  const refreshGesture = useDirectionalRefresh(handleRefresh);

  return (
    <Container>
      <View className="flex-1">
        <View className="px-4 pt-4">
        {/* Header */}
        <View className="mb-5 flex-row items-start justify-between">
          <View className="shrink gap-1">
            <Text
              className="text-[30px] font-bold tracking-tight"
              style={{ color: theme.text }}
            >
              Dashboard
            </Text>
            {lastSyncTime && (
              <View
                className="flex-row items-center gap-1 self-start rounded-full px-2 py-1"
                style={{
                  backgroundColor: isDark ? Colors.gray[900] : Colors.gray[100],
                }}
              >
                <Ionicons
                  name="refresh-outline"
                  size={12}
                  color={theme.textSecondary}
                />
                <Text
                  className="text-[10px] font-medium"
                  style={{ color: theme.textSecondary, letterSpacing: 0.2 }}
                >
                  {formatSyncTime(lastSyncTime)}
                </Text>
              </View>
            )}
          </View>
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => {
                toggleTheme();
                haptic("selection");
              }}
              accessibilityLabel="Toggle theme"
              accessibilityRole="button"
              className="p-2"
            >
              <Ionicons
                name={themeIconName}
                size={20}
                color={theme.textSecondary}
              />
            </Pressable>
            <Pressable ref={notificationBellRef} accessibilityLabel="Notifications" accessibilityRole="button"
              onPress={() => {
                setShowNoticesModal(true);
              }}
              className="p-2 relative"
            >
              <Ionicons
                name="notifications-outline"
                size={20}
                color={theme.textSecondary}
              />
              {(hasUnseenPopups || hasUnreadPortalNotices) && (
                <View
                  className="absolute right-2 top-2 h-2 w-2 rounded-full"
                  style={{ backgroundColor: Colors.status.danger }}
                />
              )}
            </Pressable>
            <Pressable onPress={() => setShowDevInfo(true)} accessibilityLabel="About" accessibilityRole="button" className="p-2">
              <Ionicons
                name="information-circle-outline"
                size={20}
                color={theme.textSecondary}
              />
            </Pressable>
            <Pressable onPress={() => router.push("/settings")} accessibilityLabel="Settings" accessibilityRole="button" className="p-2">
              <Ionicons
                name="settings-outline"
                size={20}
                color={theme.textSecondary}
              />
            </Pressable>
          </View>
        </View>

        </View>

        <ScrollView
        {...refreshGesture.touchHandlers}
          className="flex-1"
          contentContainerClassName="px-4 pb-14"
          refreshControl={
            <PullRefresh
              enabled={refreshGesture.enabled}
              refreshing={isPulling}
              onRefresh={refreshGesture.onRefresh}
            />
          }
        >
        {/* Up Next Section */}
        <UpNextSection />

        <WifixQuickAction theme={theme} />

        {/* Overdue Section */}
        {hasOverdue && (
          <View className="mb-6">
            <Pressable
              className="flex-row items-center justify-between rounded-2xl border px-4 py-3.5"
              style={{
                backgroundColor: Colors.status.danger + "15",
                borderColor: Colors.status.danger + "B3",
              }}
              onPress={() => setShowOverdue(!showOverdue)}
            >
              <View className="flex-row items-center gap-2">
                <Ionicons
                  name="alert-circle"
                  size={19}
                  color={Colors.status.danger}
                />
                <Text
                  className="text-sm font-bold uppercase tracking-wide"
                  style={{ color: Colors.status.danger }}
                >
                  {overdueEvents.length} overdue task
                  {overdueEvents.length > 1 ? "s" : ""}
                </Text>
              </View>
              <Ionicons
                name={showOverdue ? "chevron-up" : "chevron-down"}
                size={18}
                color={Colors.status.danger}
              />
            </Pressable>

            {showOverdue && (
              <View className="mt-2 gap-2">
                {overdueEvents.map((event) => (
                  <EventCard key={event.id} event={event} isOverdue />
                ))}
              </View>
            )}
          </View>
        )}

        {/* Loading shows beside the title, so nothing jumps when the events arrive. */}
        <View className="mb-4 mt-4 flex-row items-center gap-2.5">
          <Text
            className="text-lg font-bold tracking-tight"
            style={{ color: theme.text }}
          >
            Upcoming
          </Text>
          {(isHydratingFromCache || isLoading) && !isPulling && (
            <ActivityIndicator accessibilityLabel="Loading events" size="small" color={theme.textSecondary} />
          )}
        </View>

        {/* Upcoming Timeline */}
        {!isHydratingFromCache && (
          <View className="mb-6">
            <TimelineSection events={upcomingEvents} />
          </View>
        )}
        </ScrollView>
      </View>

      <FabMenu items={launcherItems} />

      {showDevInfo ? (
        <Suspense fallback={null}>
          <DevInfoModal
            visible={showDevInfo}
            onClose={() => setShowDevInfo(false)}
          />
        </Suspense>
      ) : null}

      {showNoticesModal ? (
        <Suspense fallback={null}>
          <NoticesModal
            anchorRef={notificationBellRef}
            visible={showNoticesModal}
            onClose={() => setShowNoticesModal(false)}
          />
        </Suspense>
      ) : null}
      {noticeTurn ? (
        <Suspense fallback={null}>
          <NoticePopup anchorRef={notificationBellRef} />
        </Suspense>
      ) : null}
    </Container>
  );
}
