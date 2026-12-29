import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { haptic } from "@/utils/haptics";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

interface MealDaySelectorProps {
  today: number;
  selectedDay: number;
  onSelect: (day: number) => void;
}

const DAYS = [
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
  { day: 6, label: "Sat" },
  { day: 0, label: "Sun" },
];

export function MealDaySelector({
  today,
  selectedDay,
  onSelect,
}: MealDaySelectorProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const handleSelect = (day: number) => {
    if (day !== selectedDay) haptic("selection");
    onSelect(day);
  };

  return (
    <View className="mt-2 mb-1 flex-row rounded-full border p-1" style={{ borderColor: theme.border }}>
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
                  : theme.background,
              },
              isToday &&
                !isSelected && { borderColor: theme.text, borderWidth: 1 },
            ]}
          >
            <Text
              className="text-xs font-semibold"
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
