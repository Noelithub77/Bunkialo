import { FacultyPills } from "./class-details";
import { Colors } from "@/constants/theme";
import { courses } from "@/data/timetable";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { haptic } from "@/utils/haptics";
import type { ScheduleChoice } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";

type Option = ScheduleChoice["options"][number];

export function SectionPicker({
  group, selected, onSelect,
}: {
  group: ScheduleChoice;
  selected?: Option;
  onSelect: (section: string | undefined) => void;
}) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const shared = group.id === "shared";

  return (
    <View className="gap-1">
      {group.options.map(({ section, classes }) => {
        const [, , , , code, faculty, room] = classes[0];
        const active = selected?.section === section;
        return (
          <Pressable
            key={section}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            onPress={() => {
              if (!active) haptic("selection");
              onSelect(section);
            }}
            className="min-h-12 flex-row items-center gap-3 rounded-2xl px-2 py-3"
            style={({ pressed }) => ({
              backgroundColor: active || pressed ? theme.group : "transparent",
            })}
          >
            <Text
              className="rounded-full px-2 py-1 text-xs font-bold"
              style={active ? { color: theme.onAmber, backgroundColor: theme.amberSoft } : { color: theme.text, backgroundColor: theme.group }}
            >
              {section}
            </Text>
            <View className="flex-1 gap-1">
              <Text className="text-sm font-semibold" style={{ color: theme.text }}>
                {shared ? room : courses[code]}
              </Text>
              {!shared && (
                <View className="flex-row flex-wrap items-center gap-1.5">
                  <FacultyPills faculty={faculty} />
                  <Text className="max-w-full rounded-full px-2 py-1 text-xs" style={{ color: theme.textSecondary, backgroundColor: theme.group }}>
                    {room}
                  </Text>
                </View>
              )}
            </View>
            <Ionicons
              name={active ? "checkmark-circle" : "ellipse-outline"}
              size={21}
              color={active ? theme.amberInk : theme.textSecondary}
            />
          </Pressable>
        );
      })}
      {selected && (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            haptic("selection");
            onSelect(undefined);
          }}
          className="items-center py-3"
        >
          <Text style={{ color: theme.textSecondary }}>Clear selection</Text>
        </Pressable>
      )}
    </View>
  );
}
