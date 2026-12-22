import { RiseCard } from "@/components/ui/card-rise";
import { Colors } from "@/constants/theme";
import { ACADEMIC_TERMS } from "@/data/acad-cal";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useRewind } from "@/hooks/use-rewind";
import { useRewindStore } from "@/stores/rewind-store";
import { localDate } from "@/utils/clock";
import { freshlyFinished } from "@/utils/rewind";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

/** Offers Bunkialo Rewind once a semester's classes end, until it has been opened. */
export function RewindCard({ now }: { now: Date }) {
  const term = freshlyFinished(ACADEMIC_TERMS, localDate(now));
  const seen = useRewindStore((state) => state.seenTerm);
  return term && seen !== term.id ? <Offer now={now} termId={term.id} /> : null;
}

function Offer({ now, termId }: { now: Date; termId: string }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const rewind = useRewind(now);
  if (rewind?.term.id !== termId) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Bunkialo Rewind, ${rewind.term.shortTitle}`}
      onPress={() => router.push("/rewind")}
      className="mb-2.5 active:opacity-80"
    >
      <RiseCard color={Colors.accent} className="flex-row items-center gap-3 p-3.5">
        <View className="flex-1">
          <Text className="text-[19px] font-bold leading-[22px]" style={{ color: theme.text, letterSpacing: -0.3 }}>Bunkialo Rewind</Text>
          <Text className="mt-1 text-[12.5px] font-medium" style={{ color: theme.textSecondary }}>{rewind.term.shortTitle}</Text>
        </View>
        <Ionicons name="play-circle" size={34} color={theme.amberInk} />
      </RiseCard>
    </Pressable>
  );
}
