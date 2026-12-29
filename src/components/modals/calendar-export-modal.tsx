import { Button } from "@/components/ui/button";
import { PopupSheet } from "@/components/ui/popup-sheet";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { exportFile } from "@/services/export-file";
import type { AcademicEvent, TimetableSlot } from "@/types";
import { generateICSContent, generateTimetableICSContent } from "@/utils/ics-export";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "@/components/ui/text";

type CalendarExportProps = { onClose: () => void } & (
  | { slots: TimetableSlot[] }
  | { events: AcademicEvent[]; termName: string }
);

export function CalendarExportModal(props: CalendarExportProps) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [status, setStatus] = useState<"idle" | "exporting" | "failed">("idle");
  const timetable = "slots" in props;
  const count = timetable ? props.slots.length : props.events.length;

  async function handleExport() {
    setStatus("exporting");
    try {
      const content = timetable
        ? generateTimetableICSContent(props.slots, "Bunkialo - Timetable")
        : generateICSContent(props.events, `Bunkialo - ${props.termName}`);
      const name = timetable ? "timetable" : props.termName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      await exportFile(content, `bunkialo-${name}.ics`, "text/calendar");
      props.onClose();
    } catch {
      setStatus("failed");
    }
  }

  return (
    <PopupSheet
      title={timetable ? "Export timetable" : "Export calendar"}
      icon="calendar-outline"
      onClose={props.onClose}
    >
      <ScrollView contentContainerClassName="gap-3 pb-4">
        <View className="gap-1 rounded-xl p-4" style={{ backgroundColor: theme.group }}>
          <Text className="text-base font-semibold" style={{ color: theme.text }}>
            {count} {timetable ? (count === 1 ? "class" : "classes") : (count === 1 ? "event" : "events")}
          </Text>
          <Text className="text-sm" style={{ color: theme.textSecondary }}>
            {timetable ? "Weekly until semester end" : props.termName}
          </Text>
        </View>
        {status === "failed" && (
          <Text accessibilityRole="alert" style={{ color: theme.dangerInk }}>
            Couldn’t open the calendar file. Try again.
          </Text>
        )}
      </ScrollView>
      <Button title="Export .ics" disabled={!count} loading={status === "exporting"} onPress={handleExport} />
    </PopupSheet>
  );
}
