import {
  CalendarContent,
  ChangesModal,
  EventEditorModal,
  getCurrentTerm,
  isInTerm,
  getInitialSelectedDate,
  toISODate,
} from "@/components/acad-cal";
import { CalendarExportModal } from "@/components/modals/calendar-export-modal";
import { UpNextContent } from "@/components/acad-cal/sub_tabs/upnext-content";
import { Container } from "@/components/ui/container";
import { Colors } from "@/constants/theme";
import { ACADEMIC_EVENTS } from "@/data/acad-cal";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { haptic } from "@/utils/haptics";
import type { CalendarEvent, ViewMode } from "@/stores/acad-cal-ui-store";
import { useAcadCalUIStore } from "@/stores/acad-cal-ui-store";
import { useAcademicCalendarStore } from "@/stores/academic-calendar-store";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useIsFocused } from "expo-router";
import { router } from "expo-router";
import { useEffect, useMemo } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Portal } from "@/components/ui/portal";
import { FabMenu } from "@/components/shared/fab-menu";

const VIEW_MODES: ViewMode[] = ["upnext", "calendar"];

export default function AcademicCalendarScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const isFocused = useIsFocused();
  const today = toISODate(new Date());

  const { overrides, customEvents } = useAcademicCalendarStore();

  const {
    viewMode,
    setViewMode,
    selectedDate,
    setSelectedDate,
    isEditMode,
    toggleEditMode,
    setEditMode,
    openModal,
    activeModal,
    closeModal,
  } = useAcadCalUIStore();

  const currentTerm = useMemo(() => getCurrentTerm(today), [today]);
  const termInfo = currentTerm;

  // set initial selected date on mount
  useEffect(() => {
    const initialDate = getInitialSelectedDate(today, currentTerm);
    if (!selectedDate) {
      setSelectedDate(initialDate);
    }
  }, [currentTerm, today, selectedDate, setSelectedDate]);

  // reset edit mode when leaving screen
  useEffect(() => {
    if (!isFocused) {
      setEditMode(false);
    }
  }, [isFocused, setEditMode]);

  // base events for current term
  const baseEvents = useMemo(
    () => ACADEMIC_EVENTS.filter((event) => event.termId === currentTerm.id),
    [currentTerm.id],
  );

  // merged term events (base + overrides + custom)
  const termEvents = useMemo(() => {
    const mergedBase: CalendarEvent[] = [];
    baseEvents.forEach((event) => {
      const override = overrides[event.id];
      if (override?.hidden) return;
      const mergedEvent = { ...event, ...override };
      if (mergedEvent.termId !== currentTerm.id) return;
      mergedBase.push({ ...mergedEvent, source: "base" });
    });

    const customForTerm = customEvents
      .filter((event) => isInTerm(event, currentTerm))
      .map((event) => ({ ...event, source: "custom" as const }));

    return [...mergedBase, ...customForTerm];
  }, [baseEvents, customEvents, overrides, currentTerm]);

  return (
    <Container>
      <ScrollView contentContainerClassName="p-4 pb-12">
        {/* header */}
        <View className="mb-6 flex-row items-center gap-4">
          <Pressable
            onPress={() => router.back()}
            className="h-10 w-10 items-center justify-center rounded-full"
            style={{ backgroundColor: theme.backgroundSecondary }}
            hitSlop={8}
          >
            <Ionicons name="arrow-back" size={20} color={theme.text} />
          </Pressable>
          <View className="flex-1">
            <Text className="text-2xl font-bold" style={{ color: theme.text }}>
              Calendar
            </Text>
            <Text className="mt-1 text-[13px]" style={{ color: theme.textSecondary }}>
              Academic schedule & key dates
            </Text>
          </View>
        </View>

        {/* view mode chips */}
        <View
          className="mb-4 flex-row rounded-full border p-1"
          style={{
            borderColor: theme.border,
            backgroundColor: theme.background,
          }}
        >
          {VIEW_MODES.map((mode) => {
            const isSelected = viewMode === mode;
            const selectedBg = Colors.status.info;
            const selectedText = Colors.white;
            return (
              <Pressable
                key={mode}
                onPress={() => {
                  if (!isSelected) haptic("selection");
                  setViewMode(mode);
                }}
                className="flex-1 items-center justify-center rounded-full py-2"
                style={({ pressed }) => [
                  {
                    backgroundColor: isSelected ? selectedBg : "transparent",
                    borderWidth: isSelected ? 1 : 0,
                    borderColor: isSelected ? Colors.status.info : "transparent",
                    zIndex: isSelected ? 1 : 0,
                  },
                  isSelected && {
                    shadowColor: Colors.black,
                    shadowOpacity: 0.2,
                    shadowRadius: 6,
                    shadowOffset: { width: 0, height: 2 },
                    elevation: 3,
                  },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Text
                  className="text-[13px] font-semibold"
                  style={{
                    color: isSelected ? selectedText : theme.textSecondary,
                  }}
                >
                  {mode === "calendar" ? "Calendar" : "Up Next"}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* content based on view mode */}
        {viewMode === "calendar" ? (
          <CalendarContent
            termEvents={termEvents}
            termStartDate={termInfo.startDate}
            termEndDate={termInfo.endDate}
          />
        ) : (
          <UpNextContent termEvents={termEvents} />
        )}
      </ScrollView>

      {/* FAB menu */}
      {isFocused && (
        <Portal>
          <FabMenu
            icon={isEditMode ? "checkmark" : "add"}
            items={[
              {
                key: "export",
                label: "Export to calendar",
                icon: "share-outline",
                onPress: () => openModal({ type: "export" }),
              },
              {
                key: "changes",
                label: "Changes",
                icon: "time-outline",
                onPress: () => openModal({ type: "changes" }),
              },
              {
                key: "edit",
                label: isEditMode ? "Done editing" : "Edit events",
                icon: "pencil",
                tone: isEditMode ? "info" : undefined,
                onPress: toggleEditMode,
              },
              {
                key: "add",
                label: "Add event",
                icon: "add",
                tone: "success",
                onPress: () =>
                  openModal({ type: "event-editor", event: null, mode: "create" }),
              },
            ]}
          />
        </Portal>
      )}

      {/* modals */}
      <EventEditorModal termId={currentTerm.id} />
      <ChangesModal term={currentTerm} />
      {activeModal?.type === "export" && (
        <CalendarExportModal
          onClose={closeModal}
          events={termEvents}
          termName={termInfo.shortTitle}
        />
      )}
    </Container>
  );
}
