import { scheduleDeferredTask } from "@/utils/scheduling";
import { BunkTransferModal } from "@/components/attendance/bunk-transfer-modal";
import { AllBunksContent } from "@/components/attendance/sub_tabs/all-bunks-content";
import { CoursesContent } from "@/components/attendance/sub_tabs/courses-content";
import { Container } from "@/components/ui/container";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useCourseActions } from "@/hooks/use-course-actions";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useAttendanceUIStore } from "@/stores/attendance-ui-store";
import { useAuthStore } from "@/stores/auth-store";
import { selectAllDutyLeaves, useBunkStore } from "@/stores/bunk-store";
import { useSettingsStore } from "@/stores/settings-store";
import {
  computeUnknownCount,
  formatSyncTime,
} from "@/utils/attendance-helpers";
import Ionicons from "@expo/vector-icons/Ionicons";
import { haptic } from "@/utils/haptics";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { SelectionModal } from "@/components/modals/selection-modal";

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

  const visibleAttendanceCourses = useMemo(
    () => courses.filter((course) => !hiddenCourses[course.courseId]),
    [courses, hiddenCourses],
  );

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

  const unknownCount = useMemo(
    () => computeUnknownCount(visibleAttendanceCourses, visibleBunkCourses),
    [visibleAttendanceCourses, visibleBunkCourses],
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

  const handleTabChange = (tab: "absences" | "courses") => {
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
          <View className="min-w-[45%] flex-row flex-wrap items-center justify-end gap-1 gap-y-1">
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
              onPress={() => openModal({ type: "duty-leave-list" })}
              className="flex-row items-center p-2"
            >
              <Ionicons
                name="briefcase-outline"
                size={20}
                color={Colors.status.info}
              />
              {allDutyLeaves.length > 0 && (
                <View className="ml-1 h-[18px] min-w-[18px] items-center justify-center rounded-full bg-blue-500">
                  <Text className="text-[10px] font-semibold text-white">
                    {allDutyLeaves.length}
                  </Text>
                </View>
              )}
            </Pressable>

            <Pressable
              onPress={() => openModal({ type: "unknown-status" })}
              className="flex-row items-center p-2"
            >
              <Ionicons
                name="help-circle-outline"
                size={20}
                color={Colors.status.unknown}
              />
              {unknownCount > 0 && (
                <View
                  className="ml-1 h-[18px] min-w-[18px] items-center justify-center rounded-full"
                  style={{ backgroundColor: Colors.status.unknown }}
                >
                  <Text className="text-[10px] font-semibold text-white">
                    {unknownCount}
                  </Text>
                </View>
              )}
            </Pressable>

            {isEditMode ? (
              <Pressable
                accessibilityRole="button"
                onPress={handleToggleEditMode}
                className="rounded-full px-3.5 py-2 active:opacity-70"
                style={{ backgroundColor: theme.amberSoft }}
              >
                <Text className="text-[13px] font-semibold" style={{ color: theme.amberInk }}>Done</Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Bunks options"
                onPress={() => setOptionsOpen(true)}
                className="p-2"
              >
                <Ionicons name="options-outline" size={20} color={theme.textSecondary} />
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

        {/* Tab Switcher */}
        <View
          className="flex-row rounded-xl p-1"
          style={{ backgroundColor: theme.backgroundSecondary }}
        >
          <Pressable
            onPress={() => handleTabChange("courses")}
            className="flex-1 flex-row items-center justify-center gap-1 rounded-lg py-2"
            style={
              activeTab === "courses"
                ? { backgroundColor: theme.background }
                : undefined
            }
          >
            <Ionicons
              name="list"
              size={16}
              color={activeTab === "courses" ? theme.text : theme.textSecondary}
            />
            <Text
              className="text-[13px] font-medium"
              style={{
                color:
                  activeTab === "courses" ? theme.text : theme.textSecondary,
              }}
            >
              Courses
            </Text>
          </Pressable>
          <Pressable
            onPress={() => handleTabChange("absences")}
            className="flex-1 flex-row items-center justify-center gap-1 rounded-lg py-2"
            style={
              activeTab === "absences"
                ? { backgroundColor: theme.background }
                : undefined
            }
          >
            <Ionicons
              name="calendar"
              size={16}
              color={
                activeTab === "absences" ? theme.text : theme.textSecondary
              }
            />
            <Text
              className="text-[13px] font-medium"
              style={{
                color:
                  activeTab === "absences" ? theme.text : theme.textSecondary,
              }}
            >
              All Bunks
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Tab Content */}
      {activeTab === "absences" ? <AllBunksContent /> : <CoursesContent />}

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
