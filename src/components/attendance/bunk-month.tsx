import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { localDate } from "@/utils/clock";
import { dateLabel, monthLabel } from "@/utils/leave";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import Svg, { Circle } from "react-native-svg";

const SIZE = 40;
const LINE = 2;
const RADIUS = (SIZE - LINE) / 2;
const AROUND = 2 * Math.PI * RADIUS;
/** Space between two slices, along the ring. */
const SPACE = 7;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** A faint ring with one slice for each bunk that day. */
function DayRing({ colors, strength }: { colors: string[]; strength: number }) {
  const slice = AROUND / colors.length;
  const space = colors.length > 1 ? SPACE : 0;
  return (
    <Svg width={SIZE} height={SIZE} style={{ position: "absolute" }}>
      {colors.map((color, index) => (
        <Circle
          key={index} cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={color} strokeOpacity={strength} strokeWidth={LINE} fill="none"
          strokeDasharray={[slice - space, AROUND - slice + space]} strokeDashoffset={-(slice * index + space / 2)}
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
        />
      ))}
    </Svg>
  );
}

/** One month, Monday first, with a ring around every day that has a bunk. */
export function BunkMonth({ month, rings, strength, tall = false, selected, now, onMonth, onSelect }: {
  /** The first day of the month shown. */
  month: Date;
  /** Slice colours for each `yyyy-MM-dd`. */
  rings: ReadonlyMap<string, string[]>;
  /** How solid the rings are, from 0 to 1. */
  strength?: number;
  /** Roomier weeks, where the calendar leads the page. */
  tall?: boolean;
  selected: string | null;
  now: number;
  onMonth: (month: Date) => void;
  onSelect: (date: string) => void;
}) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const [year, index] = [month.getFullYear(), month.getMonth()];
  const today = localDate(new Date(now));
  const isLatest = localDate(month).slice(0, 7) >= today.slice(0, 7);
  const blanks = (month.getDay() + 6) % 7;
  const days = Array.from({ length: new Date(year, index + 1, 0).getDate() }, (_, day) => new Date(year, index, day + 1));

  return (
    <View>
      <View className="mb-3 flex-row items-center justify-between">
        <Text accessibilityRole="header" className="text-[20px] font-bold" style={{ color: theme.text }}>
          {monthLabel(month.getTime(), now)}
        </Text>
        <View className="flex-row">
          {([["chevron-back", "Earlier month", -1], ["chevron-forward", "Later month", 1]] as const).map(([icon, label, by]) => {
            const disabled = by > 0 && isLatest;
            return (
              <Pressable
                key={icon} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={() => onMonth(new Date(year, index + by, 1))}
                className="h-11 w-11 items-center justify-center active:opacity-50" style={{ opacity: disabled ? 0.25 : 1 }}
              >
                <Ionicons name={icon} size={19} color={theme.text} />
              </Pressable>
            );
          })}
        </View>
      </View>
      <View className="flex-row">
        {WEEKDAYS.map((name) => (
          <Text key={name} accessibilityLabel={name} className="flex-1 pb-1.5 text-center text-[12px] font-medium" style={{ color: theme.textSecondary }}>{name[0]}</Text>
        ))}
      </View>
      <View className="flex-row flex-wrap">
        {Array.from({ length: blanks }, (_, blank) => <View key={`blank-${blank}`} style={{ width: `${100 / 7}%` }} />)}
        {days.map((time) => {
          const date = localDate(time);
          const day = time.getDate();
          const colors = rings.get(date);
          const isSelected = date === selected;
          const isWeekend = (blanks + day - 1) % 7 > 4;
          const isQuiet = !isSelected && date !== today && !colors && (isWeekend || date > today);
          return (
            <Pressable
              key={day} accessibilityRole="button" accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${dateLabel(time.getTime())}${colors ? `, ${colors.length} missed` : ""}`}
              onPress={() => onSelect(date)}
              className="items-center justify-center active:opacity-60" style={{ width: `${100 / 7}%`, height: tall ? 54 : 48 }}
            >
              <View className="items-center justify-center" style={{ width: SIZE, height: SIZE }}>
                {colors && <DayRing colors={colors} strength={strength ?? (isDark ? 0.5 : 0.7)} />}
                {/* Mounted only when picked: Android drops the rounding of a view that gains its background later. */}
                {isSelected && <View style={{ position: "absolute", width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.accent }} />}
                <Text
                  className={colors || date === today ? "text-[15px] font-bold" : "text-[15px]"}
                  style={{ color: isSelected ? Colors.dark.onAmber : date === today ? theme.amberInk : isQuiet ? theme.textSecondary : theme.text, opacity: isQuiet && isWeekend ? 0.6 : 1 }}
                >
                  {day}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
