import { CardGlow } from "@/components/ui/card-glow";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useTimetableStore } from "@/stores/timetable-store";
import type { PendingPeriod } from "@/utils/published-timetable";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SectionPicker } from "./section-picker";

export function PendingClass({ period }: { period: PendingPeriod }) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const [expanded, setExpanded] = useState(false);
  const { group } = period;
  const accent = theme.amberInk;
  return (
    <View
      className="ml-0.5 flex-1 overflow-hidden rounded-[16px] border px-3.5 py-2.5"
      style={{ backgroundColor: dark ? theme.background : Colors.accent + "10", borderColor: Colors.accent + "40" }}
    >
      {dark && <CardGlow color={Colors.accent} muted />}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}
        className="min-h-11 justify-center gap-2 py-1"
      >
        <View className="flex-row items-center gap-1">
          <Text className="flex-1 text-sm font-semibold" style={{ color: theme.text }}>{group.title}</Text>
          <Text className="text-xs font-semibold" style={{ color: accent }}>{expanded ? "Close" : "Choose"}</Text>
          <Ionicons name={expanded ? "chevron-up" : "chevron-down"} color={accent} size={14} />
        </View>
        {!expanded && [...period.courses].map(([name, entries]) => (
          <View key={name} className="gap-1">
            {period.courses.size > 1 || group.id === "shared" ? (
              <Text className="text-sm" style={{ color: theme.text }}>{name}</Text>
            ) : null}
            <View className="flex-row flex-wrap gap-2">
              {entries.map(({ section, faculty }) => (
                <View key={section} className="flex-row items-center gap-1">
                  <Text className="text-xs font-semibold" style={{ color: accent }}>{section}</Text>
                  <Text className="text-xs" style={{ color: theme.textSecondary }}>{faculty}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </Pressable>
      {expanded && (
        <SectionPicker
          group={group}
          onSelect={(section) => {
            if (!section) return;
            const { even2027, savePreferences } = useTimetableStore.getState();
            savePreferences({ ...even2027, sections: { ...even2027.sections, [group.id]: section } });
          }}
        />
      )}
    </View>
  );
}
