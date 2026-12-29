import { scheduleDeferredTask } from "@/utils/scheduling";
import { BunkTransferModal } from "@/components/attendance/bunk-transfer-modal";
import { AttendanceDialogs } from "@/components/attendance/attendance-dialogs";
import { AllBunksContent } from "@/components/attendance/sub_tabs/all-bunks-content";
import { CoursesContent } from "@/components/attendance/sub_tabs/courses-content";
import { LeaveContent } from "@/components/leave/leave-content";
import { Container } from "@/components/ui/container";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useCourseActions } from "@/hooks/use-course-actions";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useAttendanceUIStore, type TabType } from "@/stores/attendance-ui-store";
import { useAuthStore } from "@/stores/auth-store";
import { selectAllDutyLeaves, useBunkStore } from "@/stores/bunk-store";
import { useSettingsStore } from "@/stores/settings-store";
import { formatSyncTime } from "@/utils/attendance-helpers";
import Ionicons from "@expo/vector-icons/Ionicons";
import { haptic } from "@/utils/haptics";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  View,
} from "react-native";
import { Text } from "@/components/ui/text";
import { SelectionModal } from "@/components/modals/selection-modal";

const TABS: { tab: TabType; label: string }[] = [
  { tab: "courses", label: "Courses" },
  { tab: "absences", label: "All bunks" },
  { tab: "leave", label: "Leave" },
];

const OPTIONS = [
  { value: "edit", label: "Edit courses" },
  { value: "add", label: "Add course" },
  { value: "changes", label: "Changes" },
  { value: "duty-leave", label: "Export or import duty leave" },
  { value: "all-bunks", label: "Export or import bunks" },
];

export default function AttendanceScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const {
    courses,
    error: attendanceError,
    isLoading,
    lastSyncTime,
    fetchAttendance,
    hasHydrated: isAttendanceHydrated,
  } = useAttendanceStore();
  const { isOffline, setOffline } = useAuthStore();
  const {
    courses: bunkCourses,
    hiddenCourses,
    syncFromLms,
    hasHydrated: isBunkHydrated,
  } = useBunkStore();

  const {
    activeTab,
    setActiveTab,
    showTooltip,
    setShowTooltip,
    isEditMode,
    openModal,
    activeModal,
    closeModal,
  } = useAttendanceUIStore();
  const refreshIntervalMinutes = useSettingsStore(
    (state) => state.refreshIntervalMinutes,
  );
  const attendanceStaleMs = Math.max(5, refreshIntervalMinutes) * 60 * 1000;

  const { handleOpenCreateCourse, handleToggleEditMode } = useCourseActions();
  const [optionsOpen, setOptionsOpen] = useState(false);

  const openOption = (option: string | number) => {
    if (option === "duty-leave" || option === "all-bunks") {
      openModal({ type: "bunk-transfer", scope: option });
      return;
    }
    // The rest work on the course list and its sheets.
    setActiveTab("courses");
    if (option === "edit") handleToggleEditMode();
    else if (option === "add") handleOpenCreateCourse();
    else openModal({ type: "changes" });
  };

  const handleRefresh = useCallback(() => {
    void fetchAttendance();
  }, [fetchAttendance]);

  const visibleBunkCourses = useMemo(
    () =>
      bunkCourses.filter(
        (course) => course.isCustomCourse || !hiddenCourses[course.courseId],
      ),
    [bunkCourses, hiddenCourses],
  );

  const allDutyLeaves = useMemo(
    () => selectAllDutyLeaves(visibleBunkCourses),
    [visibleBunkCourses],
  );

  // Refresh whenever the tab becomes active and the cached portal data is stale.
  useFocusEffect(
    useCallback(() => {
      if (!isAttendanceHydrated) return undefined;
      if (isOffline && lastSyncTime === null) return undefined;
      if (isOffline) return undefined;

      const shouldRefresh =
        lastSyncTime === null || Date.now() - lastSyncTime > attendanceStaleMs;
      if (!shouldRefresh) return undefined;
      const task = scheduleDeferredTask(() => {
        if (lastSyncTime === null) {
          void fetchAttendance();
        } else {
          void fetchAttendance({ silent: true });
        }
      });
      return () => task.cancel();
    }, [
      attendanceStaleMs,
      fetchAttendance,
      isAttendanceHydrated,
      isOffline,
      lastSyncTime,
    ]),
  );

  // sync bunk store from LMS data
  useEffect(() => {
    if (!isAttendanceHydrated || !isBunkHydrated) return;
    if (courses.length === 0) return;
    const task = scheduleDeferredTask(() => {
      syncFromLms();
    });
    return () => task.cancel();
  }, [
    isAttendanceHydrated,
    isBunkHydrated,
    lastSyncTime,
    courses.length,
    syncFromLms,
  ]);

  useEffect(() => {
    if (isOffline && lastSyncTime) {
      setOffline(false);
    }
  }, [isOffline, lastSyncTime, setOffline]);

  const handleTabChange = (tab: TabType) => {
    if (tab !== activeTab) haptic("selection");
    setActiveTab(tab);
  };

  return (
    <Container>
      {/* Header */}
      <View className="mb-4 px-4 pt-4">
        <View className="flex-row flex-wrap items-center justify-between gap-y-2 mb-4">
          <View className="min-w-[40%] flex-shrink gap-0.5">
            <Text
              className="text-[28px] font-bold"
              style={{ color: theme.text }}
            >
              Attendance
            </Text>
            {lastSyncTime && (
              <Pressable
                onPressIn={() => setShowTooltip(true)}
                onPressOut={() => setShowTooltip(false)}
                className="relative self-start flex-row items-center gap-1 rounded-full px-1.5 py-0.5"
                hitSlop={8}
              >
                <Ionicons
                  name="refresh-outline"
                  size={12}
                  color={theme.textSecondary}
                />
                <Text
                  className="text-[10px] font-medium tracking-[0.2px]"
                  style={{ color: theme.textSecondary }}
                >
                  {formatSyncTime(lastSyncTime)}
                </Text>
                {showTooltip && (
                  <View
                    className="absolute right-0 top-6 z-10 rounded px-2 py-1"
                    style={{ backgroundColor: theme.backgroundSecondary }}
                  >
                    <Text
                      className="text-[11px] font-medium"
                      style={{ color: theme.text }}
                    >
                      Last refresh
                    </Text>
                  </View>
                )}
              </Pressable>
            )}
          </View>
          <View className="min-w-[45%] flex-row flex-wrap items-center justify-end gap-2">
            {Platform.OS === "web" && (
              <Pressable
                accessibilityLabel="Refresh attendance"
                accessibilityRole="button"
                className="p-2"
                disabled={isLoading}
                onPress={handleRefresh}
              >
                <Ionicons
                  name="refresh-outline"
                  size={20}
                  color={isLoading ? theme.textSecondary : Colors.status.info}
                />
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button" accessibilityLabel={`Duty leave, ${allDutyLeaves.length}`}
              onPress={() => openModal({ type: "duty-leave-list" })}
              className="h-10 flex-row items-center gap-2 rounded-full border px-3.5 active:opacity-60"
              style={{ borderColor: theme.border }}
            >
              <Ionicons name="briefcase" size={15} color={isDark ? "#8AB8FF" : Colors.status.info} />
              {allDutyLeaves.length > 0 && (
                <Text className="text-[14px] font-semibold" style={{ color: theme.text }}>{allDutyLeaves.length}</Text>
              )}
            </Pressable>

            {isEditMode ? (
              <Pressable
                accessibilityRole="button"
                onPress={handleToggleEditMode}
                className="h-10 items-center justify-center rounded-full px-4 active:opacity-70"
                style={{ backgroundColor: theme.amberSoft }}
              >
                <Text className="text-[14px] font-semibold" style={{ color: theme.onAmber }}>Done</Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Bunks options"
                onPress={() => setOptionsOpen(true)}
                className="h-10 w-10 items-center justify-center rounded-full border active:opacity-60"
                style={{ borderColor: theme.border }}
              >
                <Ionicons name="options-outline" size={18} color={theme.text} />
              </Pressable>
            )}
          </View>
        </View>

        {attendanceError ? (
          <Pressable
            className="mb-2 rounded-lg border px-3 py-2"
            onPress={handleRefresh}
            style={{ borderColor: Colors.status.danger }}
          >
            <Text className="text-xs" style={{ color: Colors.status.danger }}>
              Attendance sync failed. Tap to retry: {attendanceError}
            </Text>
          </Pressable>
        ) : null}

        <View className="flex-row rounded-full border p-1" style={{ borderColor: theme.border }}>
          {TABS.map(({ tab, label }) => {
            const selected = tab === activeTab;
            return (
              <Pressable
                key={tab} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => handleTabChange(tab)}
                className="flex-1 items-center rounded-full py-2"
                style={selected ? { backgroundColor: isDark ? "#1C1C1C" : theme.text } : undefined}
              >
                <Text className="text-[13px] font-semibold" style={{ color: selected ? (isDark ? theme.text : theme.background) : theme.textSecondary }}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {activeTab === "leave" ? <LeaveContent /> : activeTab === "absences" ? <AllBunksContent /> : <CoursesContent />}

      <AttendanceDialogs dutyLeaves={allDutyLeaves} />

      {activeModal?.type === "bunk-transfer" && (
        <BunkTransferModal
          onClose={closeModal}
          scope={activeModal.scope}
          courses={visibleBunkCourses}
        />
      )}

      <SelectionModal
        visible={optionsOpen}
        title="Bunks"
        options={OPTIONS}
        onClose={() => setOptionsOpen(false)}
        onSelect={openOption}
      />
    </Container>
  );
}
