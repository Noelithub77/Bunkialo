import React, { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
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
import { getDuePrompt, getUnseenAnnouncements, isAnnouncement } from "@/services/popup-queue";
import { usePopupStore } from "@/stores/popup-store";
import { useSettingsStore } from "@/stores/settings-store";
import type { PopupNotice } from "@/types";
import { hasNotificationPermissions, sendImmediateNotification } from "@/utils/notifications";
import { NoticeCard } from "./notice-card";

export function NoticePopup({ anchorRef }: { anchorRef: RefObject<ComponentRef<typeof View> | null> }) {
  const hasHydrated = usePopupStore((state) => state.hasHydrated);
  const seenPopupIds = usePopupStore((state) => state.seenPopupIds);
  const dismissedPopupIds = usePopupStore((state) => state.dismissedPopupIds);
  const notifiedPopupIds = usePopupStore((state) => state.notifiedPopupIds);
  const snoozedUntil = usePopupStore((state) => state.snoozedUntil);
  const firstOpenedAt = usePopupStore((state) => state.firstOpenedAt);
  const markAsSeen = usePopupStore((state) => state.markAsSeen);
  const markAsNotified = usePopupStore((state) => state.markAsNotified);
  const dismissPopups = usePopupStore((state) => state.dismissPopups);
  const snoozePopup = usePopupStore((state) => state.snoozePopup);
  const notificationsEnabled = useSettingsStore((state) => state.notificationsEnabled);

  const [current, setCurrent] = useState<PopupNotice | null>(null);
  const [visible, setVisible] = useState(false);
  // One popup each time the app opens; the rest wait for the next times.
  const hasShownRef = useRef(false);

  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const { anchored, style: anchoredStyle } = useNotificationPlacement(visible, anchorRef);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!hasHydrated || visible || hasShownRef.current) return;
    const next =
      getUnseenAnnouncements(POPUP_NOTICES, { seenPopupIds, dismissedPopupIds })[0] ??
      getDuePrompt(POPUP_NOTICES, { seenPopupIds, dismissedPopupIds, snoozedUntil, firstOpenedAt }, Date.now());
    if (!next) return;

    hasShownRef.current = true;
    progress.setValue(0);
    setCurrent(next);
    setVisible(true);
  }, [dismissedPopupIds, firstOpenedAt, hasHydrated, progress, seenPopupIds, snoozedUntil, visible]);

  useEffect(() => {
    if (!visible) return;
    Animated.spring(progress, {
      toValue: 1,
      damping: 24,
      stiffness: 180,
      mass: 0.8,
      useNativeDriver: true,
    }).start();
  }, [progress, visible]);

  useEffect(() => {
    if (visible && current) markAsSeen(current.id);
  }, [current, markAsSeen, visible]);

  useEffect(() => {
    if (!current || !notificationsEnabled) return;
    if (notifiedPopupIds.includes(current.id)) return;

    void (async () => {
      if (!(await hasNotificationPermissions())) return;
      const data: Record<string, string> = { type: "notice-popup", popupId: current.id };
      if (current.ctaAction) data.ctaAction = current.ctaAction;
      if (current.ctaUrl) data.ctaUrl = current.ctaUrl;
      try {
        await sendImmediateNotification({
          title: current.title,
          body:
            current.id === "allpyq-launch-2026-04"
              ? "Explore past papers and solutions at college.allpyq.in."
              : current.description,
          channelId: "default",
          data,
        });
        markAsNotified(current.id);
      } catch {
        // A failed system notification must not break the in-app notice.
      }
    })();
  }, [current, markAsNotified, notificationsEnabled, notifiedPopupIds]);

  const close = useCallback(
    (reason: "dismiss" | "cta" = "cta") => {
      if (current?.prompt) {
        if (reason === "cta") dismissPopups([current.id]);
        else snoozePopup(current.id, current.prompt.snoozeDays);
      }
      Animated.timing(progress, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => {
        setVisible(false);
        setCurrent(null);
      });
    },
    [current, dismissPopups, progress, snoozePopup],
  );
  const openLiveUpdatesSwitch = useLiveUpdatesSwitch(current?.ctaAction === "enable-live-updates", close);

  if (!hasHydrated || !visible || !current) return null;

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
    close("cta");
  };

  // Announcements sit over the page like other sheets; only a prompt hides it.
  const backdrop = isAnnouncement(current)
    ? isDark ? "rgba(0,0,0,0.64)" : "rgba(32,23,14,0.36)"
    : isDark ? "rgba(0,0,0,0.94)" : "rgba(15,15,15,0.72)";

  const card = <NoticeCard popup={current} onCta={hasCta ? runCta : undefined} onClose={() => close("dismiss")} />;

  const motion = {
    opacity: progress,
    transform: [
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [anchored ? 8 : 18, 0] }) },
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) },
    ],
  };

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={() => close("dismiss")}>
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
            onPress={() => close("dismiss")}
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
