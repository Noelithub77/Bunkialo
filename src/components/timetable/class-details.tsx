import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { TimetableSlot } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text, View } from "react-native";

export function LabBadge() {
  return (
    <View className="flex-row items-center gap-1 rounded-full px-2 py-1" style={{ backgroundColor: Colors.dark.amberInk }}>
      <Ionicons name="flask" size={12} color={Colors.black} />
      <Text className="text-xs font-bold" style={{ color: Colors.black }}>Lab</Text>
    </View>
  );
}

export function ClassDetails({ slot }: { slot: TimetableSlot }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const ink = { color: theme.textSecondary };
  const tutorial = slot.sessionType === "tutorial";
  if (!slot.room && !slot.faculty && !tutorial) return null;

  return (
    <View className="mt-1.5 flex-row items-center gap-1.5">
      {slot.sessionType === "lab" && <LabBadge />}
      {slot.room && (
        <View className="shrink flex-row items-center gap-1 rounded-full border px-1.5 py-[3px]" style={{ borderColor: theme.border }}>
          <Ionicons name="location-outline" size={13} color={ink.color} />
          <Text className="shrink text-xs font-semibold" style={ink}>{slot.room}</Text>
        </View>
      )}
      {slot.faculty && (
        <View className="shrink flex-row items-center gap-1 rounded-full border px-1.5 py-[3px]" style={{ borderColor: theme.border }}>
          <Ionicons name="person-outline" size={12} color={ink.color} />
          <Text className="shrink text-xs" style={ink}>{slot.faculty}</Text>
        </View>
      )}
      {tutorial && <Text className="text-xs" style={ink}>Tutorial</Text>}
    </View>
  );
}
