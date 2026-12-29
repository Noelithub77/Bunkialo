import { Stack, type StackCardInterpolationProps, type StackCardStyleInterpolator } from "expo-router/js-stack";
import { useEffect, useState } from "react";
import { useReducedMotion } from "react-native-reanimated";

const SWIPE_SETTLES_MS = 600;
const SLIDE_MS = 320;
/** How far a page moves while it fades, as on Android. */
const PAGE_SHIFT = 96;

const EASED = {
  transitionDuration: `${SLIDE_MS}ms`,
  transitionProperty: "transform, opacity",
  transitionTimingFunction: "cubic-bezier(0.2, 0.8, 0.2, 1)",
} as const;

// The browser draws the movement, so it stays smooth while a page loads. The stack only waits a moment,
// so the start is on screen, then jumps to the end and keeps the page until the movement is over.
const JUMP = {
  animation: "timing",
  config: { duration: SLIDE_MS + 40, easing: (time: number) => (time < 0.1 ? 0 : 1) },
} as const;

const between = (progress: StackCardInterpolationProps["current"]["progress"], from: number, to: number) =>
  progress.interpolate({ inputRange: [0, 1], outputRange: [from, to], extrapolate: "clamp" });

const slideAcross: StackCardStyleInterpolator = ({ current, next }) => ({
  cardStyle: {
    ...EASED,
    opacity: current.progress,
    transform: [
      { translateX: between(current.progress, PAGE_SHIFT, 0) },
      { translateX: next ? between(next.progress, 0, -PAGE_SHIFT) : 0 },
    ],
  },
});

const slideUp: StackCardStyleInterpolator = ({ current, layouts }) => ({
  cardStyle: { ...EASED, transform: [{ translateY: between(current.progress, layouts.screen.height, 0) }] },
});

const fade: StackCardStyleInterpolator = ({ current }) => ({
  cardStyle: { ...EASED, opacity: current.progress },
});

const moving = (animation: "fade" | "fade_from_right" | "slide_from_bottom", cardStyleInterpolator: StackCardStyleInterpolator) => ({
  animation,
  cardStyleInterpolator,
  transitionSpec: { close: JUMP, open: JUMP },
});
const STILL = { animation: "none" } as const;

/** Expo's native stack shows pages in a browser without any transition. This one moves them as Android does. */
export const RootStack = Stack;

/** True while the browser shows its own back swipe, as Safari does, so the page does not slide twice. */
const useBrowserSwipe = () => {
  const [swiping, setSwiping] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A browser event updates at once, while the router closes the page in a later transition.
    const onPop = (event: PopStateEvent) => {
      if (!event.hasUAVisualTransition) return;
      clearTimeout(timer);
      setSwiping(true);
      timer = setTimeout(() => setSwiping(false), SWIPE_SETTLES_MS);
    };
    window.addEventListener("popstate", onPop, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("popstate", onPop, true);
    };
  }, []);
  return swiping;
};

/** How each kind of screen opens and closes. Dragging a sheet away is left out, because it would fight scrolling. */
export const useStackLooks = () => {
  const reducedMotion = useReducedMotion();
  const still = useBrowserSwipe() || reducedMotion;
  return {
    page: {
      ...(still ? STILL : moving("fade_from_right", slideAcross)),
      // Without this the page grows with its content, and the window scrolls instead of the list.
      cardStyle: { flex: 1, overflow: "hidden" },
      gestureEnabled: false,
      headerShown: false,
    },
    fade: still ? STILL : moving("fade", fade),
    sheet: { ...(still ? STILL : moving("slide_from_bottom", slideUp)), presentation: "modal" },
  } as const;
};
