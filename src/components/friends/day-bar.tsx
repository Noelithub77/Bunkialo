import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { TEACHING_HOURS } from "@/utils/class-days";
import type { Busy, Span } from "@/utils/free-together";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

const LENGTH = TEACHING_HOURS.end - TEACHING_HOURS.start;
const share = (minute: number) => Math.min(100, Math.max(0, ((minute - TEACHING_HOURS.start) / LENGTH) * 100));
const place = ([start, end]: Span) => ({ left: `${share(start)}%`, right: `${100 - share(end)}%` }) as const;

/** One person's day as a line: classes in grey, the times everyone is free in green. */
export function DayBar({ name, busy, day, free, included = true, outdated = false, wide = false, onToggle, onRemove }: {
  name: string;
  busy: Busy[];
  day: number;
  free: Span[];
  included?: boolean;
  /** Their link is from an earlier semester. */
  outdated?: boolean;
  /** Uses the full width where no row has a remove button. */
  wide?: boolean;
  onToggle?: () => void;
  onRemove?: () => void;
}) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  return (
    <View className="flex-row items-center gap-1">
      <Pressable
        accessibilityRole={onToggle ? "checkbox" : undefined}
        accessibilityLabel={outdated ? `${name}, needs a new link` : name}
        accessibilityState={onToggle ? { checked: included } : undefined}
        disabled={!onToggle || outdated}
        onPress={onToggle}
        className="flex-1 active:opacity-70"
        style={{ opacity: included && !outdated ? 1 : 0.4 }}
      >
        <View className="flex-row items-center justify-between">
          <Text className="flex-shrink text-[15px] font-semibold" numberOfLines={1} style={{ color: theme.text }}>{name}</Text>
          {outdated ? <Text className="text-[12.5px]" style={{ color: theme.textSecondary }}>Needs a new link</Text> : null}
        </View>
        <View className="mt-2 h-7 overflow-hidden rounded-lg border" style={{ borderColor: theme.border }}>
          {included && !outdated ? free.map((span) => (
            <View key={`free-${span[0]}`} className="absolute bottom-0 top-0" style={{ ...place(span), backgroundColor: `${Colors.status.success}59` }} />
          )) : null}
          {outdated ? null : busy.filter((entry) => entry[0] === day).map(([, start, end]) => (
            <View key={start} className="absolute bottom-0 top-0" style={{ ...place([start, end]), backgroundColor: dark ? Colors.gray[700] : Colors.gray[300] }} />
          ))}
        </View>
      </Pressable>
      {onRemove ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${name}`} hitSlop={6} onPress={onRemove} className="h-10 w-9 items-center justify-center self-end active:opacity-60">
          <Ionicons name="close" size={18} color={theme.textSecondary} />
        </Pressable>
      ) : wide ? null : <View className="w-9" />}
    </View>
  );
}

/** The hours under a set of day bars. */
export function HourMarks({ wide = false }: { wide?: boolean }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <View className={`flex-row justify-between ${wide ? "" : "mr-10"}`}>
      {["9 am", "1 pm", "5:30 pm"].map((time) => (
        <Text key={time} className="text-[12px]" style={{ color: theme.textSecondary }}>{time}</Text>
      ))}
    </View>
  );
}
