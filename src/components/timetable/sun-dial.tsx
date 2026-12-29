import { Text } from "@/components/ui/text";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { LEAD_STEP_MINUTES, LONGEST_LEAD_MINUTES, SHORTEST_LEAD_MINUTES } from "@/utils/autopilot";
import { haptic } from "@/utils/haptics";
import type { ReactNode } from "react";
import { View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring, withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";

const WIDTH = 290;
const HEIGHT = 206;
const CENTER = { x: WIDTH / 2, y: 144 };
const RADIUS = 116;
/** The arc runs from two hours before class on the left to the class itself on the right. */
const CLASS_ANGLE = -15;
const SWEEP = 210;
const ARC_LENGTH = (RADIUS * SWEEP * Math.PI) / 180;
const GLOW = 112;
/** Closer to the middle than this, a finger's angle jumps around. */
const DEAD_CENTER = 44;
const TICK_MINUTES = 10;
const SPRING = { damping: 20, stiffness: 240, reduceMotion: ReduceMotion.System };

const place = (lead: number, radius = RADIUS) => {
  "worklet";
  const angle = ((CLASS_ANGLE + (SWEEP * lead) / LONGEST_LEAD_MINUTES) * Math.PI) / 180;
  return { x: CENTER.x + radius * Math.cos(angle), y: CENTER.y - radius * Math.sin(angle) };
};
/** The minutes before class under a finger. */
const leadAt = (x: number, y: number) => {
  "worklet";
  const angle = (Math.atan2(CENTER.y - y, x - CENTER.x) * 180) / Math.PI;
  const lead = (((angle < -90 ? angle + 360 : angle) - CLASS_ANGLE) / SWEEP) * LONGEST_LEAD_MINUTES;
  return Math.min(LONGEST_LEAD_MINUTES, Math.max(SHORTEST_LEAD_MINUTES, lead));
};
const snap = (lead: number) => {
  "worklet";
  return Math.round(lead / LEAD_STEP_MINUTES) * LEAD_STEP_MINUTES;
};

const [CLASS_END, EARLY_END] = [place(0), place(LONGEST_LEAD_MINUTES)];
const ARC = `M${CLASS_END.x} ${CLASS_END.y}A${RADIUS} ${RADIUS} 0 1 0 ${EARLY_END.x} ${EARLY_END.y}`;
const TICKS = Array.from({ length: LONGEST_LEAD_MINUTES / TICK_MINUTES + 1 }, (_, index) => {
  const [inner, outer] = [place(index * TICK_MINUTES, 94), place(index * TICK_MINUTES, 100)];
  return { key: index, x1: inner.x, y1: inner.y, x2: outer.x, y2: outer.y };
});
const AnimatedPath = Animated.createAnimatedComponent(Path);

/** The time between waking and class, set by dragging the sun. Use it inside a gesture root. */
export function SunDial({ lead, disabled, value, earliest, onDrag, onSettle, children }: {
  lead: number;
  disabled: boolean;
  /** Read out by TalkBack, such as "8:00, 1 hour before class". */
  value: string;
  /** The label under the left end. */
  earliest: string;
  onDrag: (lead: number) => void;
  onSettle: (lead: number) => void;
  children: ReactNode;
}) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const classInk = isDark ? "#7CC4FF" : "#1D6FB8";
  const sun = useSharedValue(lead);
  const step = useSharedValue(lead);
  const held = useSharedValue(0);

  const report = (next: number) => {
    haptic("tick");
    onDrag(next);
  };
  const pan = usePanGesture({
    enabled: !disabled,
    minDistance: 0,
    onActivate: () => {
      held.value = withTiming(1, { duration: 140 });
    },
    onUpdate: ({ x, y }) => {
      if (Math.hypot(x - CENTER.x, y - CENTER.y) < DEAD_CENTER) return;
      sun.value = leadAt(x, y);
      const next = snap(sun.value);
      if (next === step.value) return;
      step.value = next;
      scheduleOnRN(report, next);
    },
    onDeactivate: () => {
      held.value = withTiming(0, { duration: 220 });
      sun.value = withSpring(step.value, SPRING);
      scheduleOnRN(onSettle, step.value);
    },
  });
  const move = (by: number) => {
    const next = Math.min(LONGEST_LEAD_MINUTES, Math.max(SHORTEST_LEAD_MINUTES, lead + by));
    step.value = next;
    sun.value = withSpring(next, SPRING);
    onSettle(next);
  };

  const trail = useAnimatedProps(() => ({ strokeDashoffset: ARC_LENGTH * (1 - sun.value / LONGEST_LEAD_MINUTES) }));
  const sunStyle = useAnimatedStyle(() => {
    const { x, y } = place(sun.value);
    return { transform: [{ translateX: x - GLOW / 2 }, { translateY: y - GLOW / 2 }, { scale: 1 + held.value * 0.3 }] };
  });
  const tickStyle = useAnimatedStyle(() => ({ opacity: held.value }));

  return (
    <GestureDetector gesture={pan}>
      <View
        accessible accessibilityRole="adjustable" accessibilityLabel="Alarm" accessibilityValue={{ text: value }}
        accessibilityState={{ disabled }}
        accessibilityActions={disabled ? [] : [{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) => move(nativeEvent.actionName === "increment" ? LEAD_STEP_MINUTES : -LEAD_STEP_MINUTES)}
        className="self-center"
        style={{ width: WIDTH, height: HEIGHT, opacity: disabled ? 0.4 : 1 }}
      >
        <Svg width={WIDTH} height={HEIGHT}>
          <Defs>
            <LinearGradient id="day" x1="0" x2="1" y1="0" y2="0">
              <Stop offset="0" stopColor={Colors.accent} />
              <Stop offset="0.5" stopColor={Colors.accent} />
              <Stop offset="1" stopColor="#7CC4FF" />
            </LinearGradient>
          </Defs>
          <Path d={ARC} stroke={theme.border} strokeWidth={10} strokeLinecap="round" fill="none" />
          <AnimatedPath
            d={ARC} stroke="url(#day)" strokeWidth={10} strokeLinecap="round" fill="none"
            strokeDasharray={[ARC_LENGTH, ARC_LENGTH]} animatedProps={trail}
          />
        </Svg>
        <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0 }, tickStyle]}>
          <Svg width={WIDTH} height={HEIGHT}>
            <G stroke={theme.textSecondary} strokeOpacity={0.55} strokeWidth={2} strokeLinecap="round">
              {TICKS.map(({ key, ...line }) => <Line key={key} {...line} />)}
            </G>
          </Svg>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: GLOW, height: GLOW }, sunStyle]}>
          <Svg width={GLOW} height={GLOW}>
            <Defs>
              <RadialGradient id="glow">
                <Stop offset="0" stopColor={Colors.accent} stopOpacity={0.6} />
                <Stop offset="1" stopColor={Colors.accent} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={GLOW / 2} cy={GLOW / 2} r={GLOW / 2} fill="url(#glow)" />
            <Circle cx={GLOW / 2} cy={GLOW / 2} r={16} fill={Colors.accent} />
          </Svg>
        </Animated.View>
        <View pointerEvents="none" className="absolute inset-x-0 items-center" style={{ top: 66 }}>{children}</View>
        <Text className="absolute text-center text-[13px]" style={{ left: EARLY_END.x - 30, width: 60, top: EARLY_END.y + 13, color: theme.textSecondary }}>
          {earliest}
        </Text>
        <Text className="absolute text-center text-[13px]" style={{ left: CLASS_END.x - 30, width: 60, top: CLASS_END.y + 13, color: classInk }}>
          Class
        </Text>
      </View>
    </GestureDetector>
  );
}
