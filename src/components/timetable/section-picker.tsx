import { SearchInput } from "@/components/ui/search-input";
import { Colors } from "@/constants/theme";
import { courses } from "@/data/timetable/courses";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { ScheduleChoice } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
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
  const [query, setQuery] = useState("");
  const shared = group.id === "shared";
  const options = group.options.filter(({ section, classes }) => {
    const needle = query.trim().toLowerCase();
    return classes.some(([, , , , code, faculty, room]) =>
      [section, code, courses[code], faculty, room].some((value) =>
        value.toLowerCase().includes(needle),
      ),
    );
  });

  return (
    <View className="gap-1">
      {!shared && (
        <SearchInput
          accessibilityLabel={`Search ${group.title}`}
          placeholder="Search course, code or teacher"
          value={query}
          autoCorrect={false}
          onChangeText={setQuery}
          onClear={() => setQuery("")}
        />
      )}
      {!options.length && (
        <Text className="py-4 text-center" style={{ color: theme.textSecondary }}>No matching courses</Text>
      )}
      {options.map(({ section, classes }) => {
        const [, , , , code, faculty, room] = classes[0];
        const active = selected?.section === section;
        return (
          <Pressable
            key={section}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            onPress={() => onSelect(section)}
            className="min-h-12 flex-row items-center gap-3 rounded-2xl px-2 py-3"
            style={({ pressed }) => ({
              backgroundColor: active || pressed ? theme.backgroundSecondary : "transparent",
            })}
          >
            <Text
              className="rounded-lg px-2 py-1 text-xs font-bold"
              style={{ color: dark ? "#93C5FD" : "#1D4ED8", backgroundColor: Colors.status.info + "20" }}
            >
              {section}
            </Text>
            <View className="flex-1 gap-1">
              <Text className="text-sm font-semibold" style={{ color: theme.text }}>
                {shared ? room : courses[code]}
              </Text>
              {!shared && (
                <View className="flex-row flex-wrap gap-x-3 gap-y-1">
                  {[code, faculty, room].map((value) => (
                    <Text key={value} className="text-xs" style={{ color: theme.textSecondary }}>
                      {value}
                    </Text>
                  ))}
                </View>
              )}
            </View>
            <Ionicons
              name={active ? "checkmark-circle" : "ellipse-outline"}
              size={21}
              color={active ? theme.text : theme.textSecondary}
            />
          </Pressable>
        );
      })}
      {selected && (
        <Pressable accessibilityRole="button" onPress={() => onSelect(undefined)} className="items-center py-3">
          <Text style={{ color: theme.textSecondary }}>Clear selection</Text>
        </Pressable>
      )}
    </View>
  );
}
