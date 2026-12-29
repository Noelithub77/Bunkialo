import { PullRefresh } from "@/components/ui/pull-refresh";
import { useDirectionalRefresh } from "@/hooks/use-directional-refresh";
import { scheduleDeferredTask } from "@/utils/scheduling";
import { TimetableChangePrompt } from "@/components/timetable/timetable-change";
import { TimetableSetup } from "@/components/timetable/timetable-setup";
import { resolveTimetable } from "@/utils/published-timetable";
import { DaySchedule } from "@/components/timetable/day-schedule";
import { DaySelector } from "@/components/timetable/day-selector";
import { UpNextCarousel } from "@/components/timetable/upnext-carousel";
import { Container } from "@/components/ui/container";
import { GradientCard } from "@/components/ui/gradient-card";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useBunkStore } from "@/stores/bunk-store";
import { useTimetableStore } from "@/stores/timetable-store";
import { useWearTimetableStore } from "@/stores/wear-timetable-store";
import { MESS_MENU } from "@/data/mess";
import { syncWearTimetable } from "@/services/wear-timetable";
import type {
  DayOfWeek,
} from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import { haptic } from "@/utils/haptics";
import {
  router,
  useFocusEffect,
  useIsFocused,
  useLocalSearchParams,
} from "expo-router";
import type { ErrorBoundaryProps } from "expo-router";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { Text } from "@/components/ui/text";
import { FabMenu } from "@/components/shared/fab-menu";
import Autopilot from "@/utils/autopilot-native";
import { FRIENDS_ROUTE } from "@/utils/free-together";

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const colorScheme = useColorScheme();
  const theme = colorScheme === "dark" ? Colors.dark : Colors.light;

  return (
    <Container>
      <View className="flex-1 items-center justify-center gap-3 px-6">
        <Ionicons name="warning-outline" size={42} color={Colors.status.warning} />
        <Text className="text-center text-xl font-bold" style={{ color: theme.text }}>
          Timetable could not load
        </Text>
        <Text className="text-center text-sm" style={{ color: theme.textSecondary }}>
          {error.message || "An unexpected error occurred."}
        </Text>
        <Pressable
          className="rounded-xl px-4 py-3"
          style={{ backgroundColor: theme.text }}
          onPress={() => void retry()}
        >
          <Text className="font-semibold" style={{ color: theme.background }}>
            Try again
          </Text>
        </Pressable>
      </View>
    </Container>
  );
}

function defaultDay(now: Date): DayOfWeek {
  const weekdays = [1, 1, 2, 3, 4, 5, 1] as const;
  return weekdays[now.getDay()];
}

const SlotConflictModal = lazy(() =>
  import("@/components/modals/slot-conflict-modal").then((mod) => ({
    default: mod.SlotConflictModal,
  })),
);
const CalendarExportModal = lazy(() =>
  import("@/components/modals/calendar-export-modal").then((mod) => ({
    default: mod.CalendarExportModal,
  })),
);
const AutopilotSheet = lazy(() =>
  import("@/components/timetable/autopilot-sheet").then((mod) => ({
    default: mod.AutopilotSheet,
  })),
);
const WearTimetableModal = lazy(() =>
  import("@/components/timetable/wear-timetable-modal").then((mod) => ({
    default: mod.WearTimetableModal,
  })),
);

export default function TimetableScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const {
    slots,
    account,
    even2027,
    changeReviews,
    conflicts,
    lastGeneratedAt,
    isLoading,
    generateTimetable,
    resolveConflict,
    resolveAllPreferred,
    revertConflictResolution,
  } = useTimetableStore();
  const {
    courses: attendanceCourses,
    fetchAttendance,
    isLoading: isAttendanceLoading,
    hasHydrated: isAttendanceHydrated,
  } = useAttendanceStore();
  const {
    hiddenCourses,
    hasHydrated: isBunkHydrated,
    syncFromLms,
  } = useBunkStore();
  const {
    lastSyncedAt: wearLastSyncedAt,
    setSource: setWearTimetableSource,
    setLastSyncedAt: setWearLastSyncedAt,
  } = useWearTimetableStore();
  const [refreshing, setRefreshing] = useState(false);
  const [showSlotConflictModal, setShowSlotConflictModal] = useState(false);
  const [showTimetableExport, setShowTimetableExport] = useState(false);
  const [showAutopilot, setShowAutopilot] = useState(false);
  const [showWearTimetableModal, setShowWearTimetableModal] = useState(false);
  const hasGenerated = useRef(false);
  const recomputeTaskRef = useRef<ReturnType<
    typeof scheduleDeferredTask
  > | null>(null);
  const isFocused = useIsFocused();
  const params = useLocalSearchParams<{ wear?: string }>();
  const openedFromWearLink = useRef(false);
  const timetable = useMemo(() => resolveTimetable(account, even2027), [account, even2027]);
  const published = timetable.source === "published";
  const needsBatch = published && !timetable.batch;
  const [dismissedAccount, setDismissedAccount] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const batchPrompt = needsBatch && dismissedAccount !== account && params.wear !== "1";
  const pendingChange = changeReviews.find((change) => !even2027.changes?.[change.id]);
  const unresolvedConflictCount = conflicts.filter(
    (c) => c.resolvedChoice === null,
  ).length;

  useEffect(() => {
    if (params.wear !== "1") {
      openedFromWearLink.current = false;
      return;
    }
    if (isFocused && !openedFromWearLink.current) {
      openedFromWearLink.current = true;
      setShowWearTimetableModal(true);
      // Consume the one-shot watch deep-link param so revisiting Timetable never reopens the sheet.
      router.setParams({ wear: undefined });
    }
  }, [isFocused, params.wear]);

  const [now, setNow] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(() => defaultDay(now));

  const scheduleTimetableRecompute = useCallback(() => {
    recomputeTaskRef.current?.cancel();
    recomputeTaskRef.current = scheduleDeferredTask(() => {
      syncFromLms();
      generateTimetable();
    });
  }, [generateTimetable, syncFromLms]);

  useFocusEffect(
    useCallback(() => {
      const current = new Date();
      setSelectedDay(defaultDay(current));
      let timer: ReturnType<typeof setTimeout>;
      function tick() {
        setNow(new Date());
        timer = setTimeout(tick, 60_000 - Date.now() % 60_000);
      }
      tick();
      scheduleTimetableRecompute();
      return () => {
        clearTimeout(timer);
        recomputeTaskRef.current?.cancel();
      };
    }, [scheduleTimetableRecompute]),
  );

  useEffect(() => {
    if (
      !hasGenerated.current &&
      attendanceCourses.length > 0 &&
      slots.length === 0
    ) {
      const task = scheduleDeferredTask(() => {
        scheduleTimetableRecompute();
        hasGenerated.current = true;
      });
      return () => task.cancel();
    }
    return undefined;
  }, [attendanceCourses.length, scheduleTimetableRecompute, slots.length]);

  useEffect(() => {
    if (!isAttendanceHydrated || !isBunkHydrated) return;
    if (attendanceCourses.length === 0) return;
    scheduleTimetableRecompute();
    return undefined;
  }, [
    attendanceCourses,
    isAttendanceHydrated,
    isBunkHydrated,
    scheduleTimetableRecompute,
  ]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchAttendance();
      scheduleTimetableRecompute();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSyncToWear = useCallback(async (): Promise<string | null> => {
    const result = await syncWearTimetable("account");
    if (!result.ok) return result.message;
    setWearTimetableSource("account");
    setWearLastSyncedAt(result.payload.updatedAt);
    return null;
  }, [setWearLastSyncedAt, setWearTimetableSource]);

  const handleOpenConflicts = useCallback(() => {
    haptic("selection");
    setShowSlotConflictModal(true);
  }, []);

  const displaySlots = useMemo(
    () => slots.filter((slot) => !hiddenCourses[slot.courseId]),
    [slots, hiddenCourses],
  );

  if (showSlotConflictModal && conflicts.length === 0) setShowSlotConflictModal(false);

  const formatLastGenerated = (timestamp: number | null): string => {
    if (!timestamp) return "";
    const date = new Date(timestamp);
    const isToday = date.toDateString() === now.toDateString();

    if (isToday) {
      return date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: false,
      });
    }
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const refreshGesture = useDirectionalRefresh(handleRefresh);

  return (
    <Container>
      <ScrollView
        {...refreshGesture.touchHandlers}
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 96 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <PullRefresh
            enabled={refreshGesture.enabled}
            refreshing={refreshing || isAttendanceLoading}
            onRefresh={refreshGesture.onRefresh}
          />
        }
      >
        {/* header */}
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-shrink gap-0.5">
            <Text
              className="text-[28px] font-bold"
              style={{ color: theme.text }}
            >
              Timetable
            </Text>
            {!published && lastGeneratedAt && (
              <View className="flex-row items-center gap-1 self-start rounded-full px-1.5 py-0.5">
                <Ionicons
                  name="refresh-outline"
                  size={12}
                  color={theme.textSecondary}
                />
                <Text
                  className="text-[10px] font-medium tracking-[0.2px]"
                  style={{ color: theme.textSecondary }}
                >
                  {formatLastGenerated(lastGeneratedAt)}
                </Text>
              </View>
            )}
          </View>

          <View className="flex-row items-center gap-2">
            {conflicts.length > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Review timetable conflicts"
                onPress={handleOpenConflicts}
                hitSlop={8}
                className="flex-row items-center gap-1"
              >
                <Ionicons
                  name={unresolvedConflictCount ? "warning-outline" : "checkmark-circle-outline"}
                  size={18}
                  color={unresolvedConflictCount ? Colors.status.warning : theme.textSecondary}
                />
                <Text style={{ color: theme.textSecondary }}>{conflicts.length}</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Timetable settings"
              onPress={() => setSettingsOpen(true)}
              hitSlop={6}
              className="h-11 w-11 items-center justify-center rounded-full active:opacity-60"
            >
              <Ionicons name="settings-outline" size={21} color={theme.textSecondary} />
            </Pressable>
          </View>
        </View>

        {/* loading state */}
        {isLoading && slots.length === 0 && (
          <View className="items-center py-12 gap-4">
            <ActivityIndicator size="large" color={theme.text} />
            <Text className="text-sm" style={{ color: theme.textSecondary }}>
              Generating timetable...
            </Text>
          </View>
        )}

        {/* empty state */}
        {!isLoading && !published && displaySlots.length === 0 && (
          <GradientCard>
            <View className="items-center py-6 gap-2">
              <Ionicons
                name="calendar-outline"
                size={48}
                color={theme.textSecondary}
              />
              <Text
                className="text-lg font-semibold"
                style={{ color: theme.text }}
              >
                No timetable yet
              </Text>
              <Text
                className="text-sm text-center"
                style={{ color: theme.textSecondary }}
              >
                Pull to refresh to fetch attendance data and generate your
                timetable.
              </Text>
            </View>
          </GradientCard>
        )}

        {/* main content */}
        {displaySlots.length > 0 && (
          <View className="mt-3">
            <Text
              className="mb-2 text-base font-semibold tracking-[0.2px]"
              style={{ color: theme.text }}
            >
              Up next
            </Text>
            <UpNextCarousel now={now} slots={displaySlots} />
          </View>
        )}

        {(displaySlots.length > 0 || timetable.schedule) && (
          <View className="mt-4">
            <View className="flex-row items-center justify-between">
              <Text
                className="text-base font-semibold tracking-[0.2px]"
                style={{ color: theme.text }}
              >
                Schedule
              </Text>
            </View>
            <DaySelector
              today={now.getDay()}
              selectedDay={selectedDay}
              onSelect={setSelectedDay}
            />
            <DaySchedule
              now={now}
              timetable={timetable}
              slots={displaySlots}
              selectedDay={selectedDay}
            />
          </View>
        )}
      </ScrollView>

      {pendingChange && isFocused && published && !isAttendanceLoading && !refreshing &&
        !settingsOpen && !batchPrompt && !showSlotConflictModal && !showTimetableExport &&
        !showAutopilot && !showWearTimetableModal && params.wear !== "1" && (
          <TimetableChangePrompt key={pendingChange.id} change={pendingChange} />
        )}

      {(settingsOpen || (isFocused && batchPrompt)) && (
        <TimetableSetup
          visible={isFocused}
          key={batchPrompt ? `batch-${account}` : account}
          batchPrompt={batchPrompt}
          onSave={() => {
            setSettingsOpen(false);
            setDismissedAccount(null);
          }}
          onClose={() => {
            setSettingsOpen(false);
            setDismissedAccount(account);
          }}
        />
      )}

      <FabMenu
        icon="menu"
        items={[
          {
            key: "export",
            label: "Export to calendar",
            icon: "download-outline",
            onPress: () => setShowTimetableExport(true),
          },
          {
            key: "watch",
            label: "Watch sync",
            icon: "watch-outline",
            onPress: () => setShowWearTimetableModal(true),
          },
          {
            key: "friends",
            label: "Free together",
            icon: "people-outline",
            onPress: () => router.push(FRIENDS_ROUTE),
          },
          ...(Autopilot ? [{
            key: "autopilot",
            label: "Autopilot",
            icon: "sunny-outline" as const,
            onPress: () => setShowAutopilot(true),
          }] : []),
        ]}
      />

      {showAutopilot && (
        <Suspense fallback={null}>
          <AutopilotSheet onClose={() => setShowAutopilot(false)} />
        </Suspense>
      )}

      {showTimetableExport && (
        <Suspense fallback={null}>
          <CalendarExportModal
            onClose={() => setShowTimetableExport(false)}
            slots={displaySlots}
          />
        </Suspense>
      )}

      {showWearTimetableModal && (
        <Suspense fallback={null}>
          <WearTimetableModal
            accountSlotCount={displaySlots.length}
            messDayCount={MESS_MENU.length}
            lastSyncedAt={wearLastSyncedAt}
            onClose={() => {
              setShowWearTimetableModal(false);
              if (params.wear === "1") {
                router.setParams({ wear: undefined });
              }
            }}
            onSync={handleSyncToWear}
          />
        </Suspense>
      )}

      {showSlotConflictModal && conflicts.length > 0 && (
        <Suspense fallback={null}>
          <SlotConflictModal
            visible
            conflicts={conflicts}
            onResolve={resolveConflict}
            onResolveAllPreferred={resolveAllPreferred}
            onRevertConflict={revertConflictResolution}
            onClose={() => setShowSlotConflictModal(false)}
          />
        </Suspense>
      )}
    </Container>
  );
}
