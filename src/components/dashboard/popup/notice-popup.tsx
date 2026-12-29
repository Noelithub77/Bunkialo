import React, { useCallback, useEffect, useState, type ComponentRef, type RefObject } from "react";
import {
  Animated,
  Linking,
  Modal,
  Pressable,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { POPUP_NOTICES } from "@/data/popups";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLiveUpdatesSwitch } from "@/hooks/use-live-updates-switch";
import { useNotificationPlacement } from "@/hooks/use-notification-placement";
import { getUnseenNotices } from "@/services/popup-queue";
import { sendNoticeNotification } from "@/services/notice-notification";
import { useAutoPopupStore } from "@/stores/auto-popup-store";
import { usePopupStore } from "@/stores/popup-store";
import { NoticeCard } from "./notice-card";

export function NoticePopup({ anchorRef }: { anchorRef: RefObject<ComponentRef<typeof View> | null> }) {
  // Rendered only on its turn, so the notice is picked once.
  const [current] = useState(() => getUnseenNotices(POPUP_NOTICES, usePopupStore.getState())[0] ?? null);
  const endTurn = useAutoPopupStore((state) => state.close);

  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const { anchored, style: anchoredStyle } = useNotificationPlacement(current !== null, anchorRef);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!current) return;
    usePopupStore.getState().markAsSeen(current.id);
    void sendNoticeNotification(current);
    Animated.spring(progress, {
      toValue: 1,
      damping: 24,
      stiffness: 180,
      mass: 0.8,
      useNativeDriver: true,
    }).start();
  }, [current, progress]);

  const close = useCallback(() => {
    Animated.timing(progress, { toValue: 0, duration: 180, useNativeDriver: true }).start(endTurn);
  }, [endTurn, progress]);
  const openLiveUpdatesSwitch = useLiveUpdatesSwitch(current?.ctaAction === "enable-live-updates", close);

  if (!current) return null;

  const hasCta =
    (current.ctaAction === "open-url" && Boolean(current.ctaUrl)) ||
    current.ctaAction === "open-course-feedback" ||
    current.ctaAction === "enable-live-updates" ||
    current.ctaAction === "open-campus-map" ||
    current.ctaAction === "add-assistant";
  const runCta = () => {
    if (current.ctaAction === "enable-live-updates") {
      void openLiveUpdatesSwitch();
      return;
    }
    if (current.ctaAction === "open-course-feedback") router.push("/course-feedback");
    else if (current.ctaAction === "open-campus-map") router.push("/campus-map");
    // "add-assistant" needs nothing here: its two buttons open the assistant themselves.
    else if (current.ctaUrl) void Linking.openURL(current.ctaUrl);
    close();
  };

  const backdrop = isDark ? "rgba(0,0,0,0.64)" : "rgba(32,23,14,0.36)";

  const card = <NoticeCard popup={current} onCta={hasCta ? runCta : undefined} onClose={close} />;

  const motion = {
    opacity: progress,
    transform: [
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [anchored ? 8 : 18, 0] }) },
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) },
    ],
  };

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={close}>
      <View className="flex-1">
        <Animated.View
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: backdrop,
            opacity: progress,
          }}
        >
          <Pressable
            className="flex-1 web:outline-none"
            focusable={false}
            accessibilityLabel="Close"
            onPress={close}
          />
        </Animated.View>
        {anchored ? (
          <Animated.View style={[anchoredStyle, motion]}>{card}</Animated.View>
        ) : (
          <View
            pointerEvents="box-none"
            className="absolute inset-0 items-center justify-center px-4"
            style={{ paddingTop: insets.top + 16, paddingBottom: Math.max(16, insets.bottom) }}
          >
            <Animated.View style={[{ width: "100%", maxWidth: 420, flexShrink: 1 }, motion]}>
              {card}
            </Animated.View>
          </View>
        )}
      </View>
    </Modal>
  );
}
