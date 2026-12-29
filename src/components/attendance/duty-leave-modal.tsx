import { PopupSheet } from "@/components/ui/popup-sheet";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { DutyLeaveInfo } from "@/types";
import { getBunkDay } from "@/utils/duty-leave-days";
import Ionicons from "@expo/vector-icons/Ionicons";
import { FlatList, Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

/** The day as a small calendar page. */
function DayTile({ date }: { date: string }) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const [year, month, day] = date.split("-").map(Number);
  const at = new Date(year, month - 1, day);
  const ink = dark ? "#8AB8FF" : "#1D4ED8";
  return (
    <View className="w-[52px] items-center rounded-2xl border py-1.5" style={{ borderColor: Colors.status.info + "66" }}>
      <Text className="text-[11px] font-semibold" style={{ color: ink }}>{at.toLocaleDateString("en-US", { month: "short" })}</Text>
      <Text className="text-[20px] font-bold leading-[24px]" style={{ color: theme.text }}>{day}</Text>
      <Text className="text-[11px]" style={{ color: theme.textSecondary }}>{at.toLocaleDateString("en-US", { weekday: "short" })}</Text>
    </View>
  );
}

export function DutyLeaveModal({ dutyLeaves, onClose, onRemove }: {
  dutyLeaves: DutyLeaveInfo[];
  onClose: () => void;
  onRemove: (courseId: string, bunkId: string) => void;
}) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <PopupSheet title="Duty leave" onClose={onClose}>
      <FlatList
        data={dutyLeaves}
        keyExtractor={(item) => `${item.courseId}-${item.bunkId}`}
        className="flex-grow-0"
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View className="my-3 h-px" style={{ backgroundColor: theme.border }} />}
        ListEmptyComponent={
          <View className="items-center gap-2 py-8">
            <Ionicons name="briefcase-outline" size={36} color={theme.textSecondary} />
            <Text className="text-[16px] font-semibold" style={{ color: theme.text }}>No duty leave yet</Text>
            <Text className="text-center text-[13px]" style={{ color: theme.textSecondary }}>Open a course and swipe a bunk right to mark it.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View className="flex-row items-center gap-3.5">
            <DayTile date={getBunkDay(item) ?? item.date} />
            <View className="flex-1 gap-1.5">
              {item.note ? <Text className="text-[15px] font-semibold" numberOfLines={2} style={{ color: theme.text }}>{item.note}</Text> : null}
              <View className="flex-row flex-wrap gap-1.5">
                {item.courseName.split(", ").map((name) => (
                  <Text
                    key={name} numberOfLines={1} className="max-w-full rounded-full border px-2.5 py-1 text-[12px] font-medium"
                    style={{ borderColor: theme.border, color: item.note ? theme.textSecondary : theme.text }}
                  >
                    {name}
                  </Text>
                ))}
              </View>
            </View>
            <Pressable
              accessibilityRole="button" accessibilityLabel="Remove duty leave" hitSlop={4}
              onPress={() => onRemove(item.courseId, item.bunkId)}
              className="h-10 w-10 items-center justify-center rounded-full active:opacity-60"
            >
              <Ionicons name="trash-outline" size={18} color={theme.textSecondary} />
            </Pressable>
          </View>
        )}
      />
    </PopupSheet>
  );
}
