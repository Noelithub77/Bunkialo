import { haptic } from "@/utils/haptics";
import { Gesture } from "react-native-gesture-handler";
import { ReduceMotion, runOnJS, useSharedValue, withSpring } from "react-native-reanimated";

type RowSwipe = {
  width: number;
  threshold: number;
  onLeft: () => void;
  onRight?: () => void;
  leftConfirmsImmediately?: boolean;
};

export function useRowSwipe({ width, threshold, onLeft, onRight, leftConfirmsImmediately }: RowSwipe) {
  const translateX = useSharedValue(0);
  const lastCue = useSharedValue(0);

  function cue(x: number) {
    "worklet";
    const direction = x < -threshold ? -1 : x > threshold ? 1 : 0;
    if (direction < 0 && leftConfirmsImmediately) return;
    if (direction > 0 && !onRight) return;
    // Keep the cue latched through finger jitter near the threshold.
    if (direction && direction !== lastCue.value) {
      lastCue.value = direction;
      runOnJS(haptic)("action");
    }
  }

  const panGesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-15, 15])
    .onUpdate(({ translationX }) => {
      translateX.value = Math.max(-width, Math.min(onRight ? width : 0, translationX));
      cue(translationX);
    })
    .onEnd(({ translationX }, completed) => {
      if (completed) {
        cue(translationX);
        if (translationX < -threshold) runOnJS(onLeft)();
        else if (translationX > threshold && onRight) runOnJS(onRight)();
      }
      lastCue.value = 0;
      translateX.value = withSpring(0, { damping: 20, reduceMotion: ReduceMotion.System });
    });

  return { translateX, panGesture };
}
