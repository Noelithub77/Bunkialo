import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { TimetableSlot } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text, View } from "react-native";

export function LabBadge() {
  return (
    <View className="shrink-0 flex-row items-center gap-1 rounded-full px-2 py-0.5" style={{ backgroundColor: Colors.dark.amberInk }}>
      <Ionicons name="flask" size={12} color={Colors.black} />
      <Text className="text-xs font-bold" style={{ color: Colors.black }}>Lab</Text>
    </View>
  );
}

export function ClassDetails({ slot }: { slot: TimetableSlot }) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const ink = { color: dark ? Colors.gray[300] : theme.textSecondary };
  const chip = {
    backgroundColor: dark ? Colors.black + "99" : theme.background,
    borderColor: dark ? Colors.white + "26" : theme.border,
  };
  const tutorial = slot.sessionType === "tutorial";
  if (!slot.room && !slot.faculty && !tutorial) return null;

  return (
    <View className="mt-2 flex-row items-center gap-1.5">
      {slot.room && (
        <View className="shrink flex-row items-center gap-1 rounded-full border px-1.5 py-[3px]" style={chip}>
          <Ionicons name="location-outline" size={13} color={ink.color} />
          <Text className="shrink text-xs font-semibold" style={ink}>{slot.room}</Text>
        </View>
      )}
      {slot.faculty && (
        <View className="shrink flex-row items-center gap-1 rounded-full border px-1.5 py-[3px]" style={chip}>
          <Ionicons name="person-outline" size={12} color={ink.color} />
          <Text className="shrink text-xs" style={ink}>{slot.faculty}</Text>
        </View>
      )}
      {tutorial && <Text className="text-xs" style={ink}>Tutorial</Text>}
    </View>
  );
}
