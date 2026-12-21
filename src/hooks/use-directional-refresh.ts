import { haptic } from "@/utils/haptics";
import { useGestureUiStore } from "@/stores/gesture-ui-store";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GestureResponderEvent } from "react-native";
import { getRefreshGestureDirection, type RefreshGestureDirection } from "@/utils/refresh-gesture";

// Only the list under the finger reacts to a tab swipe, so other tabs never re-render.
let touchedOwner: symbol | null = null;

export function useDirectionalRefresh(onRefresh: () => void | Promise<void>) {
  const [owner] = useState(() => Symbol("refresh gesture"));
  const start = useRef({ x: 0, y: 0 });
  const direction = useRef<RefreshGestureDirection>("undecided");
  const [enabled, setEnabled] = useState(true);

  useEffect(() => useGestureUiStore.subscribe((state, previous) => {
    if (state.isTabSwipeActive && !previous.isTabSwipeActive && touchedOwner === owner) {
      direction.current = "horizontal";
      setEnabled(false);
    }
  }), [owner]);

  const onTouchStart = useCallback((event: GestureResponderEvent) => {
    touchedOwner = owner;
    start.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
    direction.current = "undecided";
    setEnabled(true);
  }, [owner]);
  const onTouchMove = useCallback((event: GestureResponderEvent) => {
    if (direction.current !== "undecided") return;
    direction.current = getRefreshGestureDirection(
      event.nativeEvent.pageX - start.current.x,
      event.nativeEvent.pageY - start.current.y,
    );
    if (direction.current === "horizontal") setEnabled(false);
  }, []);
  const refresh = useCallback(() => {
    // Keep the direction after touch end: Android may deliver onRefresh afterward.
    if (direction.current === "pull" && !useGestureUiStore.getState().isTabSwipeActive) {
      direction.current = "vertical";
      haptic("action");
      void onRefresh();
    }
  }, [onRefresh]);

  return { enabled, onRefresh: refresh, touchHandlers: { onTouchStart, onTouchMove } };
}
