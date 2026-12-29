import { Button } from "@/components/ui/button";
import { PopupSheet } from "@/components/ui/popup-sheet";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { haptic } from "@/utils/haptics";
import { formatTimeDisplay, getDayName, useTimetableStore } from "@/stores/timetable-store";
import type { TimetableChange, TimetableDecision } from "@/types";
import { decideChange } from "@/utils/timetable-changes";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ScrollView, View } from "react-native";
import { Text } from "@/components/ui/text";

export function ChangePreview({ change }: { change: TimetableChange }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <View className="gap-3">
      {change.moves.map(({ from, to }) => (
        <View key={from.id} className="gap-1.5">
          <Text className="text-base font-semibold" style={{ color: theme.text }}>
            {from.courseName}
          </Text>
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="text-sm" style={{ color: theme.textSecondary }}>
              {getDayName(from.dayOfWeek)} {formatTimeDisplay(from.startTime)}
            </Text>
            <Ionicons name="arrow-forward" size={15} color={theme.textSecondary} accessibilityLabel="moves to" />
            <Text className="text-sm font-semibold" style={{ color: theme.amberInk }}>
              {getDayName(to.dayOfWeek)} {formatTimeDisplay(to.startTime)}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export function TimetableChangePrompt({ change }: { change: TimetableChange }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const swap = change.moves.length === 2;
  function decide(decision: TimetableDecision) {
    const { even2027, savePreferences } = useTimetableStore.getState();
    savePreferences(decideChange(even2027, change, decision));
    if (decision !== "later") haptic(decision === "apply" ? "success" : "selection");
  }

  return (
    <PopupSheet
      title={swap ? "Swap weekly classes?" : "Move weekly class?"}
      icon="swap-horizontal-outline"
      onClose={() => decide("later")}
    >
      <ScrollView contentContainerClassName="gap-4">
        <Text className="text-sm leading-5" style={{ color: theme.textSecondary }}>
          {swap
            ? "Attendance shows these classes traded times in the same week."
            : "Attendance shows this new time in two separate weeks."}
        </Text>
        <ChangePreview change={change} />
        <Text className="text-sm" style={{ color: theme.textSecondary }}>
          You can change this in Timetable settings.
        </Text>
      </ScrollView>
      <View className="mt-5 flex-row gap-2">
        <Button title="Keep original" variant="secondary" onPress={() => decide("keep")} className="flex-1" />
        <Button title={swap ? "Swap classes" : "Move class"} onPress={() => decide("apply")} className="flex-1" />
      </View>
    </PopupSheet>
  );
}
