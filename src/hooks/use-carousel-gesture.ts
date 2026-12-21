import { useGestureUiStore } from "@/stores/gesture-ui-store";
import { haptic } from "@/utils/haptics";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef } from "react";

export function useCarouselGesture() {
  const owner = useRef(Symbol("carousel gesture")).current;
  const feedbackPending = useRef(false);
  const release = useCallback(() => {
    useGestureUiStore.getState().endHorizontalContentGesture(owner);
  }, [owner]);

  const finishDrag = useCallback(() => {
    feedbackPending.current = false;
  }, []);

  const cancel = useCallback(() => {
    finishDrag();
    release();
  }, [finishDrag, release]);

  useFocusEffect(useCallback(() => cancel, [cancel]));

  const onTouchStart = useCallback(() => {
    // Decide ownership before either pager starts moving. Momentum owns no touch.
    useGestureUiStore.getState().beginHorizontalContentGesture(owner);
  }, [owner]);

  const beginDrag = useCallback(() => {
    feedbackPending.current = useGestureUiStore.getState().horizontalContentGestureOwner === owner;
  }, [owner]);

  // Viewability also changes on initial positioning and automatic snap-back.
  const cardChanged = useCallback(() => {
    if (!feedbackPending.current) return;
    feedbackPending.current = false;
    if (!useGestureUiStore.getState().isTabSwipeActive) haptic("selection");
  }, []);

  return {
    touchHandlers: { onTouchStart, onTouchEnd: release, onTouchCancel: cancel },
    beginDrag,
    finishDrag,
    cardChanged,
  };
}
