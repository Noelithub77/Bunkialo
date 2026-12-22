import { Pressable, View } from "react-native";

export interface GridCell {
  key: string;
  date: string;
  label: string;
  color: string;
  attended: boolean;
}

/** Every class so far as one small square, oldest first. Missed ones stand out. */
export function AttendanceGrid({ cells, selectedDate, outline, onSelect }: {
  cells: GridCell[];
  selectedDate: string | null;
  outline: string;
  onSelect: (date: string) => void;
}) {
  return (
    <View className="mb-4 flex-row flex-wrap gap-1.5">
      {cells.map(({ key, date, label, color, attended }) => (
        <Pressable
          key={key}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ selected: date === selectedDate }}
          hitSlop={3}
          onPress={() => onSelect(date)}
          className="h-[18px] w-[18px] rounded-[5px] active:opacity-60"
          style={{ backgroundColor: color + (attended ? "59" : ""), borderWidth: date === selectedDate ? 2 : 0, borderColor: outline }}
        />
      ))}
    </View>
  );
}
