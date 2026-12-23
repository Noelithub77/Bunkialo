import React, { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import {
  Animated,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PillButton } from "@/components/ui/pill-button";
import { Colors } from "@/constants/theme";
import { POPUP_NOTICES } from "@/data/popups";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLiveUpdatesOffer } from "@/hooks/use-live-updates-offer";
import { useNotificationPlacement } from "@/hooks/use-notification-placement";
import { getDuePrompt, getUnseenAnnouncements, isAnnouncement } from "@/services/popup-queue";
import { usePopupStore } from "@/stores/popup-store";
import { useSettingsStore } from "@/stores/settings-store";
import type { PopupNotice } from "@/types";
import { hasNotificationPermissions, sendImmediateNotification } from "@/utils/notifications";
import { showLiveUpdatesSwitch } from "./live-updates-popup";
import { SpotlightHero } from "./spotlight-hero";


function NoticePage({ popup, isDark }: { popup: PopupNotice; isDark: boolean }) {
  const theme = isDark ? Colors.dark : Colors.light;
  const CustomContent = popup.customContent;
  const Banner = popup.banner;

  return (
    <View>
      {Banner ? <Banner /> : <SpotlightHero popup={popup} isDark={isDark} />}
      <View className="gap-3 px-5 pb-2">
        <Text
          className="text-center text-[21px] font-bold tracking-tight"
          style={{ color: theme.text }}
        >
          {popup.title}
        </Text>
        {CustomContent ? (
          <CustomContent popup={popup} />
        ) : (
          <Text
            className="text-center text-[16px] leading-6"
            style={{ color: theme.textSecondary }}
          >
            {popup.description}
          </Text>
        )}
      </View>
    </View>
  );
}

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
  const theme = isDark ? Colors.dark : Colors.light;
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
  const { needsSwitch, reset: resetLiveUpdates, turnOn } = useLiveUpdatesOffer(close);

  useEffect(() => {
    if (!current) resetLiveUpdates();
  }, [current, resetLiveUpdates]);

  if (!hasHydrated || !visible || !current) return null;

  const notice = needsSwitch ? showLiveUpdatesSwitch(current) : current;
  const hasCta =
    (current.ctaAction === "open-url" && Boolean(current.ctaUrl)) ||
    current.ctaAction === "open-course-feedback" ||
    current.ctaAction === "enable-live-updates" ||
    current.ctaAction === "open-campus-map";
  const runCta = () => {
    if (current.ctaAction === "enable-live-updates") {
      void turnOn();
      return;
    }
    if (current.ctaAction === "open-course-feedback") router.push("/course-feedback");
    else if (current.ctaAction === "open-campus-map") router.push("/campus-map");
    else if (current.ctaUrl) void Linking.openURL(current.ctaUrl);
    close("cta");
  };

  // Announcements sit over the page like other sheets; only a prompt hides it.
  const backdrop = isAnnouncement(current)
    ? isDark ? "rgba(0,0,0,0.64)" : "rgba(32,23,14,0.36)"
    : isDark ? "rgba(0,0,0,0.94)" : "rgba(15,15,15,0.72)";

  const card = (
    <View
      testID="announcement-panel"
      accessibilityLabel={notice.title}
      className="w-full shrink overflow-hidden rounded-3xl border"
      style={{
        backgroundColor: theme.sheet,
        borderColor: theme.sheetBorder,
        shadowColor: Colors.black,
        shadowOffset: { width: 0, height: 20 },
        shadowOpacity: isDark ? 0.5 : 0.16,
        shadowRadius: 40,
        elevation: 16,
      }}
    >
      <ScrollView className="shrink" bounces={false}>
        <NoticePage popup={notice} isDark={isDark} />
      </ScrollView>

      <View className="gap-1 px-5 pt-3" style={{ paddingBottom: 16 }}>
        {hasCta ? (
          <PillButton variant={current.ctaTint ? "tint" : "accent"} label={notice.ctaLabel ?? "Open"} icon={current.ctaIcon} onPress={runCta} />
        ) : null}
        {current.secondaryCta ? (
          <PillButton
            variant="soft"
            accessibilityRole="link"
            className="mt-1.5"
            label={current.secondaryCta.label}
            icon={current.secondaryCta.icon}
            onPress={() => {
              if (current.secondaryCta) void Linking.openURL(current.secondaryCta.url);
              close("dismiss");
            }}
          />
        ) : null}
        {current.closeButton ? null : (
          <PillButton variant="ghost" label="Got it" onPress={() => close("dismiss")} />
        )}
      </View>

      {current.closeButton ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={8}
          onPress={() => close("dismiss")}
          className="absolute right-3.5 top-3.5 h-8 w-8 items-center justify-center rounded-full active:opacity-70"
          style={{ backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }}
        >
          <Ionicons name="close" size={18} color={theme.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );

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
            className="flex-1"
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
