import { haptic } from "@/utils/haptics";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { PopupSheet } from "@/components/ui/popup-sheet";
import { useState } from "react";
import {
  View,
  Pressable,
} from "react-native";
import { Text } from "@/components/ui/text";
import { Calendar, type DateData } from "@/components/ui/lazy-calendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Colors, CalendarTheme } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

interface AddBunkModalProps {
  courseName: string;
  onClose: () => void;
  onAdd: (date: string, timeSlot: string, note: string) => void;
}

const TIME_SLOTS = [
  "8AM - 9AM",
  "9AM - 10AM",
  "10AM - 11AM",
  "11AM - 12PM",
  "12PM - 1PM",
  "1PM - 2PM",
  "2PM - 3PM",
  "3PM - 4PM",
  "4PM - 5PM",
];

// format date for display: "2026-01-15" -> "Wed 15 Jan 2026"
const formatDateForRecord = (dateString: string, timeSlot: string): string => {
  const date = new Date(dateString);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  const day = days[date.getDay()];
  const dateNum = date.getDate();
  const month = months[date.getMonth()];
  const year = date.getFullYear();

  return `${day} ${dateNum} ${month} ${year} ${timeSlot}`;
};

export function AddBunkModal({
  courseName,
  onClose,
  onAdd,
}: AddBunkModalProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const calTheme = isDark ? CalendarTheme.dark : CalendarTheme.light;

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const [today] = useState(() => new Date().toISOString().split("T")[0]);

  const handleAdd = () => {
    if (selectedDate && selectedSlot) {
      const formattedDate = formatDateForRecord(selectedDate, selectedSlot);
      onAdd(formattedDate, selectedSlot, note);
      onClose();
    }
  };

  const canAdd = selectedDate && selectedSlot;

  return (
    <PopupSheet onClose={onClose} title="Add bunk" icon="calendar-outline">
      <Text
        className="mt-1 mb-4 text-[13px]"
        style={{ color: theme.textSecondary }}
      >
        {courseName}
      </Text>

      <KeyboardAwareScrollView
        bottomOffset={32}
        keyboardShouldPersistTaps="handled"
        className="flex-grow-0"
        showsVerticalScrollIndicator={false}
      >
        {/* calendar */}
        <Text
          className="mb-2 text-[13px] font-medium"
          style={{ color: theme.text }}
        >
          Date
        </Text>
        <View
          className="overflow-hidden rounded-xl border"
          style={{ borderColor: theme.border }}
        >
          <Calendar
            onDayPress={(day: DateData) => {
              if (selectedDate !== day.dateString) haptic("selection");
              setSelectedDate(day.dateString);
            }}
            markedDates={
              selectedDate
                ? {
                    [selectedDate]: {
                      selected: true,
                      selectedColor: Colors.status.info,
                    },
                  }
                : {}
            }
            maxDate={today}
            theme={{
              calendarBackground: "transparent",
              dayTextColor: calTheme.dayTextColor,
              textDisabledColor: calTheme.textDisabledColor,
              monthTextColor: calTheme.monthTextColor,
              arrowColor: calTheme.arrowColor,
              todayTextColor: calTheme.todayTextColor,
              textDayFontSize: 14,
              textMonthFontSize: 14,
              textMonthFontWeight: "600",
            }}
          />
        </View>

        {/* time slots */}
        <Text
          className="mb-2 mt-4 text-[13px] font-medium"
          style={{ color: theme.text }}
        >
          Time
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {TIME_SLOTS.map((slot) => {
            const isSelected = selectedSlot === slot;
            return (
              <Pressable
                key={slot}
                onPress={() => setSelectedSlot(slot)}
                className="min-h-11 justify-center rounded-full border px-3 py-2"
                style={[
                  { borderColor: theme.border },
                  isSelected && {
                    backgroundColor: theme.amberSoft,
                    borderColor: theme.amberSoft,
                  },
                ]}
              >
                <Text
                  className="text-[12px]"
                  style={[
                    { color: theme.textSecondary },
                    isSelected && {
                      color: theme.onAmber,
                      fontWeight: "500",
                    },
                  ]}
                >
                  {slot}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* note */}
        <View className="mt-4">
          <Input
            label="Note (optional)"
            placeholder="e.g. Sick leave"
            value={note}
            onChangeText={setNote}
          />
        </View>
      </KeyboardAwareScrollView>

      {/* actions */}
      <View className="mt-6 w-full flex-row gap-2">
        <Button
          title="Cancel"
          variant="secondary"
          onPress={onClose}
          className="flex-1"
        />
        <Button
          title="Add bunk"
          onPress={handleAdd}
          disabled={!canAdd}
          className="flex-1"
        />
      </View>
    </PopupSheet>
  );
}
