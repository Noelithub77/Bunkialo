import type { ConnectionTone } from "@/components/wifix/connection-status";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Circle, G, Path } from "react-native-svg";

const VIEW_BOX = "4 -12 224 146";
const SIZE = { width: 208, height: 136 };
const LETTERS = "M14 64L28 120L43 78L58 120L72 64M94 86V120M118 120V64H146M118 92H140M168 62V120M190 86L218 120M218 86L190 120";
const MAST = { x: 168, y: 40 };
const DIM = 0.22;

/** One wave of the signal. It passes by while WiFix is busy, and stays lit once Wi-Fi works. */
function Wave({ index, color, busy, lit }: { index: number; color: string; busy: boolean; lit: boolean }) {
  const opacity = useSharedValue(DIM);
  useEffect(() => {
    opacity.value = withDelay(index * 160, busy
      ? withRepeat(withSequence(withTiming(1, { duration: 420 }), withTiming(DIM, { duration: 560 }), withTiming(DIM, { duration: 420 })), -1)
      : withTiming(lit ? 1 : DIM, { duration: 260 }));
  }, [busy, index, lit, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const radius = 17 + index * 13;
  const reach = radius * Math.SQRT1_2;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg {...SIZE} viewBox={VIEW_BOX}>
        <Path
          d={`M${MAST.x - reach} ${MAST.y - reach}A${radius} ${radius} 0 0 1 ${MAST.x + reach} ${MAST.y - reach}`}
          stroke={color} strokeWidth={7.5} strokeLinecap="round" fill="none"
        />
      </Svg>
    </Animated.View>
  );
}

/** The WiFix name, whose tall i sends the signal. `WifixLogo.kt` draws the same on Android's sign-in screen. */
export function WifixLogo({ busy, tone }: { busy: boolean; tone: ConnectionTone }) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const amber = isDark ? Colors.accent : "#C88608";
  const color = busy ? amber : { good: theme.goodInk, "needs-you": amber, bad: theme.dangerInk, quiet: theme.textSecondary }[tone];
  return (
    <View style={SIZE} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg {...SIZE} viewBox={VIEW_BOX}>
        <Path d={LETTERS} stroke={theme.text} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <G fill={color}>
          <Circle cx={94} cy={65} r={7.5} />
          <Circle cx={MAST.x} cy={MAST.y} r={7.5} />
        </G>
      </Svg>
      {[0, 1, 2].map((index) => <Wave key={index} index={index} color={color} busy={busy} lit={tone === "good"} />)}
    </View>
  );
}
