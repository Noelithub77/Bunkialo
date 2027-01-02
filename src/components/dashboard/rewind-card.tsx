import { RiseCard } from "@/components/ui/card-rise";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useStudentCalendar } from "@/stores/student-calendar";
import { useAttendanceStore } from "@/stores/attendance-store";
import { useRewindStore } from "@/stores/rewind-store";
import { localDate } from "@/utils/clock";
import { freshlyFinished } from "@/utils/rewind";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

/** Offers Bunkialo Rewind once a semester's classes end, until it has been opened. */
export function RewindCard({ now }: { now: Date }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const term = freshlyFinished(useStudentCalendar().terms, localDate(now));
  const seen = useRewindStore((state) => state.seenTerm);
  // Rewind reads the portal only once opened, so any attendance shows the login works.
  const connected = useAttendanceStore((state) => state.courses.length > 0);
  if (!term || !connected || seen === term.id) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Bunkialo Rewind, ${term.shortTitle}`}
      onPress={() => router.push("/rewind")}
      className="mb-2.5 active:opacity-80"
    >
      <RiseCard color={null} className="flex-row items-center gap-3 p-3.5">
        <View className="flex-1">
          <Text className="text-[19px] font-bold leading-[22px]" style={{ color: theme.text, letterSpacing: -0.3 }}>Bunkialo Rewind</Text>
          <Text className="mt-1 text-[12.5px] font-medium" style={{ color: theme.textSecondary }}>{term.shortTitle}</Text>
        </View>
        <Ionicons name="play-circle" size={34} color={theme.amberInk} />
      </RiseCard>
    </Pressable>
  );
}
