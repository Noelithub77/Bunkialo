import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { TimetableSlot } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text, View } from "react-native";

export function ClassDetails({ slot }: { slot: TimetableSlot }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const ink = { color: theme.textSecondary };
  if (!slot.room) return null;

  return (
    <View className="mt-1.5 flex-row flex-wrap items-center gap-x-2 gap-y-1">
      <View className="flex-row items-center gap-1 rounded-full px-2 py-1" style={{ backgroundColor: theme.backgroundSecondary + "DD" }}>
        <Ionicons name="location-outline" size={13} color={ink.color} />
        <Text className="text-xs font-semibold" style={ink}>{slot.room}</Text>
      </View>
      {slot.faculty && (
        <View className="max-w-full flex-row items-center gap-1 rounded-full px-2 py-1" style={{ backgroundColor: theme.backgroundSecondary + "A6" }}>
          <Ionicons name="person-outline" size={12} color={ink.color} />
          <Text className="shrink text-xs" style={ink}>{slot.faculty}</Text>
        </View>
      )}
      {slot.sessionType === "tutorial" && (
        <Text className="text-xs" style={ink}>Tutorial</Text>
      )}
    </View>
  );
}
