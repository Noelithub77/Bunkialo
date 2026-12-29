import { CardGlow } from "@/components/ui/card-glow";
import { Colors } from "@/constants/theme";
import { courses, term } from "@/data/timetable";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { ScheduleChoice } from "@/types";
import { timetableColor } from "@/utils/course-color";
import { haptic } from "@/utils/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

type Option = ScheduleChoice["options"][number];

// Sections of one course share a code. An elective offers different courses.
export function isElective({ id, options }: ScheduleChoice) {
  return id !== "shared" && new Set(options.map(({ classes }) => classes[0][4])).size > 1;
}

function describe(group: ScheduleChoice, { section, classes }: Option) {
  const [, , , , code, faculty, room] = classes[0];
  if (group.id === "shared") return { name: `Section ${section}`, detail: room };
  if (!isElective(group)) return { name: faculty, detail: room };
  return { name: courses[code].replace(/^Introduction to /, ""), detail: faculty };
}

function CourseTint({ option }: { option: Option }) {
  const dark = useColorScheme() === "dark";
  const color = timetableColor(`${term.id}:${option.classes[0][4]}`);
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[color + (dark ? "38" : "24"), color + "00"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0.65, y: 0.3 }}
      style={{ position: "absolute", inset: 0 }}
    />
  );
}

export function ElectiveCard({
  group, selected, hint, open, onToggle, onSelect,
}: {
  group: ScheduleChoice;
  selected?: Option;
  hint?: string;
  open: boolean;
  onToggle: () => void;
  onSelect: (section: string | undefined) => void;
}) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const elective = isElective(group);
  const picked = selected && describe(group, selected);
  const title = picked && elective && !open ? picked.name : elective ? "Choose your elective" : group.title;
  const detail = open ? undefined : picked ? (elective ? picked.detail : `${picked.name} · ${picked.detail}`) : hint;
  const highlighted = open || !selected;

  return (
    <View
      className="overflow-hidden rounded-2xl border"
      style={{
        backgroundColor: theme.background,
        borderColor: highlighted ? Colors.accent + (dark ? "4D" : "99") : theme.sheetBorder,
      }}
    >
      {highlighted ? <CardGlow color={Colors.accent} muted /> : <CourseTint option={selected} />}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="min-h-14 flex-row items-center gap-3 px-3.5 py-3"
        onPress={onToggle}
      >
        <View className="flex-1 gap-0.5">
          <Text className="text-[15px] font-semibold" style={{ color: theme.text }}>{title}</Text>
          {detail && <Text className="text-[13px]" style={{ color: theme.textSecondary }}>{detail}</Text>}
        </View>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={theme.textSecondary} />
      </Pressable>
      {open && (
        <View className="gap-2 px-3 pb-3">
          {group.options.map((option) => {
            const { name, detail } = describe(group, option);
            const active = selected?.section === option.section;
            return (
              <Pressable
                key={option.section}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                className="min-h-14 flex-row items-center gap-3 overflow-hidden rounded-xl border px-3 py-2.5 active:opacity-60"
                style={{
                  backgroundColor: theme.background,
                  borderColor: active ? Colors.accent : theme.sheetBorder,
                }}
                onPress={() => {
                  if (!active) haptic("selection");
                  onSelect(option.section);
                }}
              >
                <CourseTint option={option} />
                <View className="flex-1 gap-0.5">
                  <Text className="text-sm font-semibold" style={{ color: theme.text }}>{name}</Text>
                  <Text className="text-[13px]" style={{ color: theme.textSecondary }}>{detail}</Text>
                </View>
                <Ionicons
                  name={active ? "radio-button-on" : "radio-button-off"}
                  size={20}
                  color={active ? theme.amberInk : theme.textSecondary}
                />
              </Pressable>
            );
          })}
          {selected && (
            <Pressable
              accessibilityRole="button"
              className="min-h-11 items-center justify-center"
              onPress={() => {
                haptic("selection");
                onSelect(undefined);
              }}
            >
              <Text className="text-sm" style={{ color: theme.textSecondary }}>Clear selection</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}
