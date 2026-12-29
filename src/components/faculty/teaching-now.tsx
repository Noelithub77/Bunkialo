import { Colors } from "@/constants/theme";
import { useClassDay } from "@/hooks/use-class-day";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useMinute } from "@/hooks/use-minute";
import { teachingDay } from "@/utils/campus-map/free-now";
import { TEACHING_HOURS } from "@/utils/class-days";
import { clockText, nowMinute } from "@/utils/clock";
import { useMemo } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/text";

const { start: DAY_START, end: DAY_END } = TEACHING_HOURS;
const share = (minute: number) => `${Math.min(100, Math.max(0, ((minute - DAY_START) / (DAY_END - DAY_START)) * 100))}%` as const;

/** Whether a professor is in class, with their teaching day as one line. Hidden outside working hours. */
export function TeachingNow({ facultyId }: { facultyId: string }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [now] = useMinute();
  const classDay = useClassDay(now);
  const day = now.getDay();
  const periods = useMemo(() => (classDay ? teachingDay(facultyId, day) : null), [classDay, facultyId, day]);
  const minute = nowMinute(now);
  if (!periods || minute < DAY_START || minute >= DAY_END) return null;

  const teaching = periods.find(({ start, end }) => start <= minute && minute < end);
  const next = periods.find(({ start }) => start > minute);
  const color = teaching ? Colors.status.warning : Colors.status.success;
  const detail = teaching
    ? `${teaching.room.replaceAll("-", " ")}, until ${clockText(teaching.end)}`
    : next ? `Next class ${clockText(next.start)}` : "No more classes today";
  return (
    <View className="mb-4 rounded-xl p-4" style={{ backgroundColor: theme.backgroundSecondary }}>
      <View className="flex-row items-center gap-2">
        <View className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
        <Text className="text-[16px] font-semibold" style={{ color: theme.text }}>{teaching ? "Teaching now" : "No class now"}</Text>
        <Text className="flex-1 text-right text-[13px]" numberOfLines={1} style={{ color: theme.textSecondary }}>{detail}</Text>
      </View>
      {periods.length > 0 ? (
        <View className="mt-4 h-2.5 rounded-full" style={{ backgroundColor: theme.border }}>
          {periods.map(({ start, end }) => (
            <View
              key={start}
              className="absolute bottom-0 top-0 rounded-full"
              style={{ left: share(start), right: `${100 - parseFloat(share(end))}%`, backgroundColor: Colors.status.warning, opacity: end <= minute ? 0.4 : 1 }}
            />
          ))}
          <View className="absolute -bottom-1 -top-1 w-[3px] rounded-full" style={{ left: share(minute), backgroundColor: theme.text }} />
        </View>
      ) : null}
    </View>
  );
}
