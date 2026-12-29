import type { Colors } from "@/constants/theme";
import type { NotificationConcern } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { Modal, Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";

interface NotificationInboxControlsProps {
  concern: NotificationConcern;
  counts: Record<NotificationConcern, number>;
  hasCurrentItems: boolean;
  hasCurrentUnread: boolean;
  hasAnyItems: boolean;
  theme: typeof Colors.light;
  onConcernChange: (value: NotificationConcern) => void;
  onMarkCurrentRead: () => void;
  onRequestClearCurrent: () => void;
  onRequestClearAll: () => void;
  onClose: () => void;
}

const concernOptions: {
  value: NotificationConcern;
  label: string;
}[] = [
  { value: "all", label: "All" },
  { value: "attendance", label: "Attendance" },
  { value: "app", label: "App" },
];

export function NotificationInboxControls({
  concern,
  counts,
  hasCurrentItems,
  hasCurrentUnread,
  hasAnyItems,
  theme,
  onConcernChange,
  onMarkCurrentRead,
  onRequestClearCurrent,
  onRequestClearAll,
  onClose,
}: NotificationInboxControlsProps) {
  const [moreMenuVisible, setMoreMenuVisible] = React.useState(false);

  return (
    <View
      className="gap-4 border-b px-5 pb-4 pt-5"
      style={{ borderColor: theme.border }}
    >
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text
            className="text-[22px] font-bold tracking-tight"
            style={{ color: theme.text }}
          >
            Notifications
          </Text>
        </View>
        <View className="flex-row items-center gap-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notification actions"
            onPress={() => setMoreMenuVisible(true)}
            className="h-10 w-10 items-center justify-center rounded-full active:opacity-60"
            style={{ backgroundColor: theme.group }}
          >
            <Ionicons
              name="ellipsis-horizontal"
              size={20}
              color={theme.textSecondary}
            />
          </Pressable>
          <Modal
            visible={moreMenuVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setMoreMenuVisible(false)}
          >
            <Pressable
              className="flex-1"
              onPress={() => setMoreMenuVisible(false)}
            >
              <View
                className="absolute right-6 top-20 min-w-[210px] overflow-hidden rounded-[20px] border py-1.5 shadow-lg"
                style={{
                  backgroundColor: theme.group,
                  borderColor: theme.border,
                }}
              >
                <Pressable
                  accessibilityRole="menuitem"
                  disabled={!hasCurrentUnread}
                  onPress={() => {
                    setMoreMenuVisible(false);
                    onMarkCurrentRead();
                  }}
                  className="h-11 flex-row items-center gap-3 px-4 active:opacity-70"
                  style={{ opacity: hasCurrentUnread ? 1 : 0.4 }}
                >
                  <Ionicons
                    name="checkmark-done-outline"
                    size={18}
                    color={theme.textSecondary}
                  />
                  <Text
                    className="text-[14px]"
                    style={{ color: theme.text }}
                  >
                    {concern === "all"
                      ? "Mark all read"
                      : `Mark ${concern} read`}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="menuitem"
                  disabled={!hasCurrentItems}
                  onPress={() => {
                    setMoreMenuVisible(false);
                    onRequestClearCurrent();
                  }}
                  className="h-11 flex-row items-center gap-3 px-4 active:opacity-70"
                  style={{ opacity: hasCurrentItems ? 1 : 0.4 }}
                >
                  <Ionicons
                    name="albums-outline"
                    size={18}
                    color={theme.textSecondary}
                  />
                  <Text
                    className="text-[14px]"
                    style={{ color: theme.text }}
                  >
                    {concern === "all" ? "Clear inbox" : `Clear ${concern}`}
                  </Text>
                </Pressable>
                {concern !== "all" && (
                  <>
                    <View
                      className="my-1 h-px"
                      style={{ backgroundColor: theme.border }}
                    />
                    <Pressable
                      accessibilityRole="menuitem"
                      disabled={!hasAnyItems}
                      onPress={() => {
                        setMoreMenuVisible(false);
                        onRequestClearAll();
                      }}
                      className="h-11 flex-row items-center gap-3 px-4 active:opacity-70"
                      style={{ opacity: hasAnyItems ? 1 : 0.4 }}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={18}
                        color={theme.textSecondary}
                      />
                      <Text
                        className="text-[14px]"
                        style={{ color: theme.text }}
                      >
                        Clear everything
                      </Text>
                    </Pressable>
                  </>
                )}
              </View>
            </Pressable>
          </Modal>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close notifications"
            onPress={onClose}
            className="h-10 w-10 items-center justify-center rounded-full active:opacity-60"
            style={{ backgroundColor: theme.group }}
          >
            <Ionicons name="close" size={20} color={theme.textSecondary} />
          </Pressable>
        </View>
      </View>

      <View
        className="flex-row rounded-xl p-1"
        style={{ backgroundColor: theme.group }}
      >
        {concernOptions.map((option) => {
          const selected = concern === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="tab"
              accessibilityLabel={option.label}
              accessibilityState={{ selected }}
              onPress={() => onConcernChange(option.value)}
              className="flex-1 flex-row items-center justify-center gap-1.5 rounded-lg px-2 py-2"
              style={
                selected ? { backgroundColor: theme.amberSoft } : undefined
              }
            >
              {option.value === "all" ? (
                <Text
                  className="text-[13px] font-semibold"
                  style={{ color: selected ? theme.onAmber : theme.textSecondary }}
                >
                  All
                </Text>
              ) : (
                <Ionicons
                  name={
                    option.value === "attendance"
                      ? "school-outline"
                      : "sparkles-outline"
                  }
                  size={18}
                  color={selected ? theme.onAmber : theme.textSecondary}
                />
              )}
              <Text
                className="text-[10px]"
                style={{
                  color: selected ? theme.onAmber : theme.textSecondary,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {counts[option.value]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
