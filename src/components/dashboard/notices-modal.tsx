import { useNotificationPlacement } from "@/hooks/use-notification-placement";
import LiveUpdates from "@/utils/live-updates/native";
import { presentPortalNotification } from "@/utils/portal-notification";
import { useAttendanceStore } from "@/stores/attendance-store";
import { NotificationInboxControls } from "@/components/dashboard/notification-inbox-controls";
import { NotificationListItem } from "@/components/dashboard/notification-list-item";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import { Colors } from "@/constants/theme";
import { POPUP_NOTICES } from "@/data/popups";
import { isNoticeListed } from "@/services/popup-queue";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { ATTENDANCE_PORTAL_URL } from "@/services/auth/attendance-auth";
import { usePopupStore } from "@/stores/popup-store";
import { usePortalNotificationStore } from "@/stores/portal-notification-store";
import type { NotificationConcern, NotificationInboxItem } from "@/types";
import {
  getNotificationPriority,
  isNotificationRecent,
} from "@/utils/notification-inbox";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import React from "react";
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { Text } from "@/components/ui/text";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface NoticesModalProps {
  anchorRef: React.RefObject<React.ComponentRef<typeof View> | null>;
  visible: boolean;
  onClose: () => void;
}

type ClearTarget = "current" | "all";

const makePortalUrl = (link: string): string =>
  link.startsWith("http")
    ? link
    : `${ATTENDANCE_PORTAL_URL}${link.startsWith("/") ? "" : "/"}${link}`;

export function NoticesModal({ visible, onClose, anchorRef }: NoticesModalProps) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const insets = useSafeAreaInsets();
  const { style: placement } = useNotificationPlacement(visible, anchorRef);
  // Android keeps the full-height inbox under the header; the bell-anchored sheet is web-only.
  const panelLayout =
    Platform.OS === "web"
      ? [placement, { height: Math.min(600, placement.maxHeight) }]
      : { flex: 1, marginHorizontal: 12, marginTop: 56, marginBottom: insets.bottom + 14 };
  const [concern, setConcern] = React.useState<NotificationConcern>("all");
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [clearTarget, setClearTarget] = React.useState<ClearTarget | null>(
    null,
  );

  const courses = useAttendanceStore((state) => state.courses);
  const portalItems = usePortalNotificationStore((state) => state.items);
  const markPortalRead = usePortalNotificationStore((state) => state.markRead);
  const markAllPortalRead = usePortalNotificationStore(
    (state) => state.markAllRead,
  );
  const dismissPortal = usePortalNotificationStore((state) => state.dismiss);
  const prunePortal = usePortalNotificationStore((state) => state.pruneExpired);
  const seenPopupIds = usePopupStore((state) => state.seenPopupIds);
  const dismissedPopupIds = usePopupStore((state) => state.dismissedPopupIds);
  const firstOpenedAt = usePopupStore((state) => state.firstOpenedAt);
  const markPopupSeen = usePopupStore((state) => state.markAsSeen);
  const dismissPopups = usePopupStore((state) => state.dismissPopups);
  const prunePopups = usePopupStore((state) => state.pruneExpiredPopups);

  React.useEffect(() => {
    if (!visible) return;
    prunePortal();
    prunePopups();
  }, [prunePopups, prunePortal, visible]);

  const notifications = React.useMemo<NotificationInboxItem[]>(() => {
    const attendanceItems: NotificationInboxItem[] = portalItems
      .filter((item) => isNotificationRecent(item.createdAt))
      .map((item) => ({
        id: `attendance-${item.id}`,
        sourceId: item.id,
        source: "attendance",
        priority: getNotificationPriority(item.kind),
        ...presentPortalNotification(item, courses),
        kind: item.kind,
        createdAt: item.createdAt,
        isRead: item.readAt !== null,
        action: item.link
          ? {
              type: "openUrl" as const,
              label: "Open attendance",
              url: makePortalUrl(item.link),
            }
          : undefined,
      }));

    const appItems: NotificationInboxItem[] = POPUP_NOTICES.filter(
      (notice) =>
        isNoticeListed(notice, { seenPopupIds, firstOpenedAt }) &&
        isNotificationRecent(notice.timestamp) &&
        !dismissedPopupIds.includes(notice.id),
    ).map((notice) => ({
      id: `app-${notice.id}`,
      sourceId: notice.id,
      source: "app",
      kind: "APP",
      priority: getNotificationPriority("APP", notice.isImportant),
      title: notice.title,
      body: notice.description,
      createdAt: notice.timestamp,
      isRead: seenPopupIds.includes(notice.id),
      imageSource: isDark
        ? (notice.imageSourceDark ?? notice.imageSource)
        : (notice.imageSourceLight ?? notice.imageSource),
      action:
        notice.ctaAction === "open-url" && notice.ctaUrl
          ? {
              type: "openUrl" as const,
              label: notice.ctaLabel ?? "Open",
              url: notice.ctaUrl,
            }
          : notice.ctaAction === "open-course-feedback"
            ? {
                type: "openCourseFeedback" as const,
                label: notice.ctaLabel ?? "Open",
              }
            : notice.ctaAction === "open-campus-map"
              ? { type: "openCampusMap" as const, label: notice.ctaLabel ?? "Open" }
              : notice.ctaAction === "enable-live-updates"
                ? { type: "openLiveUpdates" as const, label: notice.ctaLabel ?? "Open" }
              : notice.ctaAction === "add-assistant"
                ? { type: "openSettings" as const, label: notice.ctaLabel ?? "Open" }
                : undefined,
    }));

    return [...attendanceItems, ...appItems].sort(
      (first, second) =>
        new Date(second.createdAt).getTime() -
          new Date(first.createdAt).getTime() ||
        first.id.localeCompare(second.id),
    );
  }, [courses, dismissedPopupIds, firstOpenedAt, isDark, portalItems, seenPopupIds]);

  const filteredNotifications = React.useMemo(
    () =>
      concern === "all"
        ? notifications
        : notifications.filter((item) => item.source === concern),
    [concern, notifications],
  );

  const currentItems = React.useMemo(
    () =>
      concern === "all"
        ? notifications
        : notifications.filter((item) => item.source === concern),
    [concern, notifications],
  );
  const concernCounts = React.useMemo<Record<NotificationConcern, number>>(
    () => ({
      all: notifications.filter((item) => !item.isRead).length,
      attendance: notifications.filter(
        (item) => item.source === "attendance" && !item.isRead,
      ).length,
      app: notifications.filter((item) => item.source === "app" && !item.isRead)
        .length,
    }),
    [notifications],
  );
  const markCurrentRead = (): void => {
    if (concern !== "app") void markAllPortalRead();
    if (concern !== "attendance")
      currentItems
        .filter((item) => item.source === "app" && !item.isRead)
        .forEach((item) => markPopupSeen(item.sourceId));
  };

  const clearNotifications = (target: ClearTarget): void => {
    const items = target === "all" ? notifications : currentItems;
    dismissPortal(
      items
        .filter((item) => item.source === "attendance")
        .map((item) => item.sourceId),
    );
    dismissPopups(
      items
        .filter((item) => item.source === "app")
        .map((item) => item.sourceId),
    );
    setExpandedId(null);
    setClearTarget(null);
  };

  const handleItemPress = (item: NotificationInboxItem): void => {
    setExpandedId((current) => (current === item.id ? null : item.id));
    markItemRead(item);
  };

  const markItemRead = (item: NotificationInboxItem): void => {
    if (item.isRead) return;
    if (item.source === "attendance") {
      void markPortalRead(item.sourceId);
    } else {
      markPopupSeen(item.sourceId);
    }
  };

  const clearItem = (item: NotificationInboxItem): void => {
    if (item.source === "attendance") {
      dismissPortal([item.sourceId]);
    } else {
      dismissPopups([item.sourceId]);
    }
    setExpandedId((current) => (current === item.id ? null : current));
  };

  const handleItemAction = (item: NotificationInboxItem): void => {
    if (!item.action) return;
    if (item.action.type === "openUrl") {
      void Linking.openURL(item.action.url);
      return;
    }
    if (item.action.type === "openLiveUpdates") {
      LiveUpdates?.openPromotionSettings();
      return;
    }
    onClose();
    if (item.action.type === "openSettings") return router.push("/settings");
    router.push(item.action.type === "openCampusMap" ? "/campus-map" : "/course-feedback");
  };

  const emptyMessage =
    notifications.length === 0
      ? "No notifications yet."
      : "No notifications in this tab.";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View
            className="flex-1"
            style={{
              backgroundColor:
                isDark && Platform.OS !== "web"
                  ? "rgba(0,0,0,0.82)"
                  : "rgba(0,0,0,0.45)",
            }}
          >
            <Pressable className="absolute inset-0" onPress={onClose} />
            <View
              testID="notification-inbox-panel"
              className="overflow-hidden rounded-3xl border"
              style={[panelLayout, {
                backgroundColor: theme.sheet,
                borderColor: theme.sheetBorder,
              }]}
            >
              <NotificationInboxControls
                concern={concern}
                counts={concernCounts}
                hasCurrentItems={currentItems.length > 0}
                hasCurrentUnread={currentItems.some((item) => !item.isRead)}
                hasAnyItems={notifications.length > 0}
                theme={theme}
                onConcernChange={setConcern}
                onMarkCurrentRead={markCurrentRead}
                onRequestClearCurrent={() => setClearTarget("current")}
                onRequestClearAll={() => setClearTarget("all")}
                onClose={onClose}
              />

              <ScrollView
                contentInsetAdjustmentBehavior="automatic"
                showsVerticalScrollIndicator={false}
                contentContainerClassName="gap-3 p-4 pb-8"
              >
                {filteredNotifications.length === 0 ? (
                  <View className="items-center gap-3 px-6 py-16">
                    <View
                      className="h-14 w-14 items-center justify-center rounded-2xl"
                      style={{ backgroundColor: theme.backgroundSecondary }}
                    >
                      <Ionicons
                        name="checkmark-done-outline"
                        size={24}
                        color={theme.textSecondary}
                      />
                    </View>
                    <Text
                      className="text-center text-[13px]"
                      style={{ color: theme.textSecondary }}
                    >
                      {emptyMessage}
                    </Text>
                  </View>
                ) : (
                  filteredNotifications.map((item) => (
                    <NotificationListItem
                      key={item.id}
                      item={item}
                      expanded={expandedId === item.id}
                      theme={theme}
                      onPress={() => handleItemPress(item)}
                      onAction={() => handleItemAction(item)}
                      onMarkRead={() => markItemRead(item)}
                      onClear={() => clearItem(item)}
                    />
                  ))
                )}
              </ScrollView>
            </View>

            <ConfirmModal
              visible={clearTarget !== null}
              title={
                clearTarget === "all" ? "Clear everything?" : "Clear this tab?"
              }
              message="Cleared notifications stay hidden after the next sync."
              confirmText="Clear"
              variant="destructive"
              icon="trash-outline"
              onCancel={() => setClearTarget(null)}
              onConfirm={() => clearNotifications(clearTarget ?? "current")}
            />
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}
