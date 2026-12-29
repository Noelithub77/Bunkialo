import { facultyProfileIds } from "@/data/timetable";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { TimetableSlot } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

export function LabBadge() {
  return (
    <View className="shrink-0 flex-row items-center gap-1 rounded-full px-2 py-0.5" style={{ backgroundColor: Colors.dark.amberInk }}>
      <Ionicons name="flask" size={12} color={Colors.black} />
      <Text className="text-xs font-bold" style={{ color: Colors.black }}>Lab</Text>
    </View>
  );
}

function FacultyPills({ faculty }: { faculty: string }) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const color = dark ? Colors.gray[300] : theme.textSecondary;
  return faculty.split(" & ").map((name) => {
    const id = facultyProfileIds[name];
    if (!id) {
      return <Text key={name} className="text-xs" style={{ color: theme.textSecondary }}>{name}</Text>;
    }
    return (
      <Pressable
        key={id}
        accessibilityRole="link"
        accessibilityLabel={`Open ${name}’s faculty profile`}
        hitSlop={{ top: 7, bottom: 7, left: 2, right: 2 }}
        onPress={(event) => {
          event.stopPropagation();
          router.push({ pathname: "/faculty/[id]", params: { id } });
        }}
        className="max-w-full flex-row items-center gap-1 rounded-full border px-1.5 py-[3px] active:opacity-60"
        style={{
          backgroundColor: dark ? Colors.black + "99" : theme.background,
          borderColor: dark ? Colors.white + "26" : theme.border,
        }}
      >
        <Ionicons name="person-outline" size={12} color={color} />
        <Text className="shrink text-xs" style={{ color }}>{name}</Text>
      </Pressable>
    );
  });
}

function RoomPill({ room }: { room: string }) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const color = dark ? Colors.gray[300] : theme.textSecondary;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Show the way to ${room}`}
      // The two ECE labs, LAB-ECE1 and LAB-ECE2, are not on the map.
      disabled={room.startsWith("LAB-")}
      hitSlop={{ top: 7, bottom: 7, left: 2, right: 2 }}
      onPress={(event) => {
        event.stopPropagation();
        router.push({ pathname: "/campus-map", params: { room } });
      }}
      className="shrink flex-row items-center gap-1 rounded-full border px-1.5 py-[3px] active:opacity-60"
      style={{
        backgroundColor: dark ? Colors.black + "99" : theme.background,
        borderColor: dark ? Colors.white + "26" : theme.border,
      }}
    >
      <Ionicons name="location-outline" size={13} color={color} />
      <Text className="shrink text-xs font-semibold" style={{ color }}>{room}</Text>
    </Pressable>
  );
}

export function ClassDetails({ slot }: { slot: TimetableSlot }) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const ink = { color: dark ? Colors.gray[300] : theme.textSecondary };
  const tutorial = slot.sessionType === "tutorial";
  if (!slot.room && !slot.faculty && !tutorial) return null;

  return (
    <View className="mt-2 flex-row flex-wrap items-center gap-1.5">
      {slot.room && <RoomPill room={slot.room} />}
      {slot.faculty && <FacultyPills faculty={slot.faculty} />}
      {tutorial && <Text className="text-xs" style={ink}>Tutorial</Text>}
    </View>
  );
}
