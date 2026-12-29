import { Stack } from "expo-router";
import type { ComponentProps } from "react";

type ScreenOptions = ComponentProps<typeof Stack.Screen>["options"];

const LOOKS = {
  page: { headerShown: false },
  fade: { animation: "fade" },
  sheet: { animation: "slide_from_bottom", fullScreenGestureEnabled: true, gestureEnabled: true, presentation: "modal" },
} as const satisfies Record<string, ScreenOptions>;

export const RootStack = Stack;

/** How each kind of screen opens and closes. */
export const useStackLooks = () => LOOKS;
