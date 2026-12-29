import { Colors } from "@/constants/theme";
import type { useCourseStanding } from "@/hooks/use-course-standing";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useAttendanceUIStore } from "@/stores/attendance-ui-store";
import { haptic } from "@/utils/haptics";
import { REQUIRED_PERCENT, SAFE_PERCENT } from "@/utils/attendance-limits";
import { useId } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";

const [WIDTH, HEIGHT, RADIUS, LINE] = [280, 142, 104, 11];
const MIDDLE = { x: WIDTH / 2, y: 122 };

/** The point at a share of the half circle, from the left end. */
const at = (share: number, radius = RADIUS) => ({
  x: MIDDLE.x - radius * Math.cos(Math.PI * share),
  y: MIDDLE.y - radius * Math.sin(Math.PI * share),
});
const arc = (share: number) => {
  const [from, to] = [at(0), at(share)];
  return `M${from.x} ${from.y}A${RADIUS} ${RADIUS} 0 0 1 ${to.x} ${to.y}`;
};

/** Attendance as a half circle with a mark at 80%, and the bunks left inside it. A tap counts them against 80% instead. */
export function AttendanceArc({ standing: { attended, total, percent, count } }: { standing: ReturnType<typeof useCourseStanding> }) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const gradient = `arc-${useId().replace(/:/g, "")}`;
  const toggle = useAttendanceUIStore((state) => state.toggleBunkBasis);
  const hasClasses = total > 0;
  if (!hasClasses && !count) return null;

  const isLow = (hasClasses && percent < REQUIRED_PERCENT) || (count !== null && count.value < 0);
  const line = isLow ? theme.dangerInk : Colors.accent;
  const share = Math.min(1, Math.max(0.01, percent / 100));
  const [end, markFrom, markTo] = [at(share), at(SAFE_PERCENT / 100, RADIUS + 13), at(SAFE_PERCENT / 100, RADIUS + 19)];
  // Before the course has its credits there are no bunks to count, so the percentage takes their place.
  const number = count ? String(Math.abs(count.value)) : `${Math.round(percent)}%`;
  const caption = !count ? `${attended} of ${total}` : count.basis === "from-80" ? count.caption : count.value < 0 ? "bunks over" : "bunks left";

  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${number} ${caption}${hasClasses ? `, ${Math.round(percent)}% attendance` : ""}`}
      accessibilityHint="Switches between this semester and 80%" disabled={!count}
      onPress={() => {
        haptic("selection");
        toggle();
      }}
      className="items-center self-center active:opacity-70" style={{ width: WIDTH, height: hasClasses ? HEIGHT : undefined }}
    >
      {hasClasses && (
        <Svg width={WIDTH} height={HEIGHT} style={{ position: "absolute" }}>
          <Defs>
            <LinearGradient id={gradient} x1={MIDDLE.x - RADIUS} y1={0} x2={MIDDLE.x + RADIUS} y2={0} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={line} stopOpacity={0.35} />
              <Stop offset="0.8" stopColor={line} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Path d={arc(1)} stroke={theme.text} strokeOpacity={isDark ? 0.1 : 0.07} strokeWidth={LINE} strokeLinecap="round" fill="none" />
          <Path d={arc(share)} stroke={`url(#${gradient})`} strokeWidth={LINE} strokeLinecap="round" fill="none" />
          <Circle cx={end.x} cy={end.y} r={9.5} fill={theme.background} stroke={line} strokeWidth={4} />
          <Path d={`M${markFrom.x} ${markFrom.y}L${markTo.x} ${markTo.y}`} stroke={theme.text} strokeOpacity={0.7} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      )}
      <View className="items-center" style={{ marginTop: hasClasses ? 42 : 0 }}>
        <Text className="font-semibold" style={{ color: isLow ? theme.dangerInk : theme.amberInk, fontSize: count ? 60 : 46, lineHeight: 64, letterSpacing: -2, fontVariant: ["tabular-nums"] }}>{number}</Text>
        <Text className="text-[14px]" style={{ color: theme.textSecondary }}>{caption}</Text>
      </View>
    </Pressable>
  );
}
