import { RiseCard } from "@/components/ui/card-rise";
import { Ring } from "@/components/ui/ring";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { Rewind } from "@/utils/rewind";
import { Text, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";

type PageKey = "classes" | "bunks" | "favourite" | "streak" | "finish";

export interface RewindPageInfo {
  key: PageKey;
  color: string;
  /** The whole page as one sentence, for sharing and screen readers. */
  label: string;
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const times = (count: number) => (count === 1 ? "once" : count === 2 ? "twice" : `${count} times`);
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : word === "class" ? "es" : "s"}`;

/** One idea a page, leaving out the ones with nothing to say. */
export function rewindPages({ classes, bunks, mostBunked, streak, percent }: Rewind): RewindPageInfo[] {
  return [
    { key: "classes", color: Colors.accent, label: plural(classes, "class") },
    { key: "bunks", color: "#F2645A", label: bunks ? plural(bunks, "bunk") : "not a single bunk" },
    ...(mostBunked
      ? [{ key: "favourite" as const, color: "#8B5CF6", label: `${mostBunked.name}, bunked ${times(mostBunked.count)}` }]
      : []),
    { key: "streak", color: "#2E8BE6", label: `${plural(streak, "class")} in a row without a bunk` },
    { key: "finish", color: "#22C55E", label: `${percent}% attendance` },
  ];
}

export function RewindPage({ page, rewind }: { page: RewindPageInfo; rewind: Rewind }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <RiseCard color={page.color} className="p-6">
      <Text className="text-[14px] font-semibold" style={{ color: theme.textSecondary }}>
        {rewind.term.shortTitle}{rewind.finished ? "" : " so far"}
      </Text>
      <Animated.View
        key={page.key} entering={FadeInUp.duration(350)} accessible accessibilityLabel={page.label}
        style={{ flex: 1, justifyContent: "center" }}
      >
        <Story page={page} rewind={rewind} />
      </Animated.View>
      <Text className="text-[14px] font-bold" style={{ color: theme.text }}>Bunkialo Rewind</Text>
    </RiseCard>
  );
}

function Big({ value, children }: { value: string | number; children: string }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <>
      <Text className="font-bold" style={{ color: theme.text, fontSize: 92, lineHeight: 98, letterSpacing: -4 }}>{value}</Text>
      <Text className="mt-1 text-[24px] font-semibold leading-[30px]" style={{ color: theme.text }}>{children}</Text>
    </>
  );
}

function Story({ page, rewind }: { page: RewindPageInfo; rewind: Rewind }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const { classes, courses, bunks, weekdays, mostBunked, best, streak, percent } = rewind;
  const quiet = { color: theme.textSecondary };
  switch (page.key) {
    case "classes":
      return <Big value={classes}>{`classes across ${plural(courses, "course")}`}</Big>;
    case "bunks": {
      if (!bunks) return <Big value={0}>bunks. Not a single one.</Big>;
      const most = Math.max(...weekdays);
      const days = weekdays[5] ? weekdays : weekdays.slice(0, 5);
      return (
        <>
          <Big value={bunks}>{`${bunks === 1 ? "bunk" : "bunks"}, mostly on ${DAYS[weekdays.indexOf(most)]}s`}</Big>
          <View className="mt-8 h-28 flex-row items-end gap-2.5">
            {days.map((count, day) => (
              <View key={DAYS[day]} className="flex-1 items-center gap-2">
                <View className="w-full rounded-lg" style={{ height: 6 + (count / most) * 74, backgroundColor: count === most ? page.color : theme.border }} />
                <Text className="text-[13px] font-medium" style={quiet}>{DAYS[day].slice(0, 3)}</Text>
              </View>
            ))}
          </View>
        </>
      );
    }
    case "favourite":
      return (
        <>
          <Text className="text-[17px] font-semibold" style={quiet}>Your favourite class to bunk</Text>
          <Text className="mt-3 text-[38px] font-bold leading-[43px]" numberOfLines={4} style={{ color: theme.text, letterSpacing: -1 }}>{mostBunked?.name}</Text>
          <Text className="mt-4 text-[20px] font-semibold" style={{ color: theme.text }}>Bunked {times(mostBunked?.count ?? 0)}</Text>
        </>
      );
    case "streak":
      return <Big value={streak}>{`${streak === 1 ? "class" : "classes"} in a row without a bunk`}</Big>;
    case "finish":
      return (
        <View className="items-center">
          <Ring share={percent / 100} color={page.color} track={theme.border} size={196} width={16}>
            <Text className="font-bold" style={{ color: theme.text, fontSize: 50, letterSpacing: -2 }}>{percent}%</Text>
          </Ring>
          <Text className="mt-6 text-[24px] font-semibold" style={{ color: theme.text }}>attendance</Text>
          {best ? <Text className="mt-2 text-center text-[15px]" style={quiet}>Best in {best.name}, {best.percent}%</Text> : null}
        </View>
      );
  }
}
