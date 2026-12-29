import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { DayOfWeek } from "@/types";
import { haptic } from "@/utils/haptics";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

interface DaySelectorProps {
  today: number;
  selectedDay: DayOfWeek;
  onSelect: (day: DayOfWeek) => void;
}

const DAYS: { day: DayOfWeek; label: string }[] = [
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
];

export function DaySelector({ today, selectedDay, onSelect }: DaySelectorProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const handleSelect = (day: DayOfWeek) => {
    if (day !== selectedDay) haptic("selection");
    onSelect(day);
  };

  return (
    <View
      className="mt-2 flex-row rounded-full border p-1"
      style={{ backgroundColor: theme.background, borderColor: theme.border }}
    >
      {DAYS.map(({ day, label }) => {
        const isSelected = day === selectedDay;
        const isToday = day === today;

        return (
          <Pressable
            key={day}
            onPress={() => handleSelect(day)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            className="flex-1 items-center rounded-full py-2"
            style={[
              {
                backgroundColor: isSelected
                  ? theme.text
                  : "transparent",
              },
              isToday &&
                !isSelected && { borderColor: theme.border, borderWidth: 1 },
            ]}
          >
            <Text
              className="text-[13px] font-semibold"
              style={[
                { color: isSelected ? theme.background : theme.text },
                !isSelected && !isToday && { color: theme.textSecondary },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
