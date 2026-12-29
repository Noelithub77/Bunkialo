import { RiseCard } from "@/components/ui/card-rise";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { clockText, nowMinute } from "@/utils/clock";
import type { Span } from "@/utils/free-together";
import { View } from "react-native";
import { Text } from "@/components/ui/text";

const spanText = ([start, end]: Span) => `${clockText(start)} to ${clockText(end)}`;

/** The next free stretch of a day in large text, with later ones below. */
export function FreeCard({ label, free, day, now, none }: {
  label?: string;
  free: Span[];
  day: number;
  now: Date;
  /** Shown when the whole day is taken. */
  none: string;
}) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const today = day === now.getDay();
  const [next, ...later] = today ? free.filter(([, end]) => end > nowMinute(now)) : free;
  return (
    <View className="min-h-[120px]">
      <RiseCard color={next ? Colors.status.success : null} className="p-4">
        {label ? <Text className="mb-1.5 text-[13px] font-medium" style={{ color: theme.textSecondary }}>{label}</Text> : null}
        <Text className="text-[26px] font-bold leading-[31px]" style={{ color: theme.text, letterSpacing: -0.5 }}>
          {!next ? (free.length ? "Nothing left today" : none) : today && next[0] <= nowMinute(now) ? `Free now, till ${clockText(next[1])}` : spanText(next)}
        </Text>
        {later.length > 0 ? (
          <View className="mt-3 flex-row flex-wrap gap-2">
            {later.map((span) => (
              <View key={span[0]} className="rounded-full border px-3 py-1.5" style={{ borderColor: theme.border, backgroundColor: theme.background }}>
                <Text className="text-[13px] font-medium" style={{ color: theme.text }}>{spanText(span)}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </RiseCard>
    </View>
  );
}
