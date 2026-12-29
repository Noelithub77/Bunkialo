import { appFont } from "@/components/ui/text";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { haptic } from "@/utils/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

const HEIGHT = 56;
const INSET = 4;
const KNOB = { width: 64, height: HEIGHT - INSET * 2 - 2, borderRadius: 24 };
/** How far along counts as a yes. Letting go earlier slides it back. */
const FAR_ENOUGH = 0.9;
const SPRING = { damping: 22, stiffness: 220, reduceMotion: ReduceMotion.System };

/** A yes that takes a full slide, for things that cannot be taken back. Use it inside a gesture root. */
export function SlideToConfirm({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  const [width, setWidth] = useState(0);
  const travel = Math.max(1, width - KNOB.width - INSET * 2 - 2);
  const x = useSharedValue(0);
  const done = useSharedValue(false);

  const confirm = () => {
    haptic("action");
    onConfirm();
  };

  const pan = usePanGesture({
    enabled: width > 0,
    onUpdate: ({ translationX }) => {
      if (!done.value) x.value = Math.min(travel, Math.max(0, translationX));
    },
    onDeactivate: () => {
      if (done.value) return;
      done.value = x.value >= travel * FAR_ENOUGH;
      x.value = withSpring(done.value ? travel : 0, SPRING);
      if (done.value) scheduleOnRN(confirm);
    },
  });

  // Animated views take no class names here, so theirs are plain styles.
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const trail = useAnimatedStyle(() => ({ width: KNOB.width + x.value, opacity: Math.min(1, x.value / 40) * 0.28 }));
  const words = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, (x.value / travel) * 1.6) }));

  return (
    <GestureDetector gesture={pan}>
      <View
        accessible accessibilityRole="button" accessibilityLabel={label}
        accessibilityActions={[{ name: "activate" }]} onAccessibilityAction={confirm}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        className="justify-center overflow-hidden rounded-full border"
        style={{ height: HEIGHT, borderColor: theme.border }}
      >
        <Animated.Text style={[appFont,{ textAlign: "center", paddingLeft: KNOB.width, paddingRight: 16, fontSize: 15, fontWeight: "600", color: theme.text }, words]}>
          {label}
        </Animated.Text>
        <Animated.View style={[{ position: "absolute", left: INSET, height: KNOB.height, borderRadius: KNOB.borderRadius, backgroundColor: Colors.accent }, trail]} />
        <Animated.View style={[{ position: "absolute", left: INSET, ...KNOB, alignItems: "center", justifyContent: "center", backgroundColor: Colors.accent }, knob]}>
          <Ionicons name="arrow-forward" size={20} color={Colors.dark.onAmber} />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
