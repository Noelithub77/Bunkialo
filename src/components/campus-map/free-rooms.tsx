import { Colors } from "@/constants/theme";
import { useClassDay } from "@/hooks/use-class-day";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useMinute } from "@/hooks/use-minute";
import type { CampusPlace } from "@/types";
import { freeRooms } from "@/utils/campus-map/free-now";
import { clockText, nowMinute } from "@/utils/clock";
import { useMemo } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/text";

/** Classrooms with no class right now, nearest first. Tapping one shows the way. */
export function FreeRooms({ from, onPick }: { from: CampusPlace | null; onPick: (place: CampusPlace) => void }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [now] = useMinute();
  const classDay = useClassDay(now);
  const day = now.getDay();
  const minute = nowMinute(now);
  const rooms = useMemo(() => (classDay ? freeRooms(day, minute, from) : []), [classDay, day, minute, from]);
  if (rooms.length === 0) return null;
  return (
    <View className="flex-row items-center pt-3">
      <Text className="pl-4 pr-3 text-[13px] font-semibold" style={{ color: theme.textSecondary }}>Free now</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 16 }}>
        {rooms.map(({ place, until }) => (
          <Pressable
            key={place.id}
            accessibilityRole="button"
            accessibilityLabel={`${place.tag}, free ${until === null ? "for the rest of the day" : `until ${clockText(until)}`}`}
            accessibilityHint="Shows the way"
            onPress={() => onPick(place)}
            className="h-10 flex-row items-center gap-2 rounded-full border px-3.5 active:opacity-60"
            style={{ borderColor: theme.border }}
          >
            <Text className="text-[14px] font-semibold" style={{ color: theme.text }}>{place.tag}</Text>
            <Text className="text-[12.5px]" style={{ color: theme.textSecondary }}>
              {until === null ? "all day" : `till ${clockText(until)}`}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
