import { haptic } from "@/utils/haptics";
import { Button } from "@/components/ui/button";
import { PopupSheet } from "@/components/ui/popup-sheet";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useCallback, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Text } from "@/components/ui/text";

interface WearTimetableModalProps {
  accountSlotCount: number;
  messDayCount: number;
  lastSyncedAt: number | null;
  onClose: () => void;
  onSync: () => Promise<string | null>;
}

type SyncStatus = "idle" | "syncing" | "synced" | "error";

export function WearTimetableModal({
  accountSlotCount,
  messDayCount,
  lastSyncedAt,
  onClose,
  onSync,
}: WearTimetableModalProps) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const [status, setStatus] = useState<SyncStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const runSync = useCallback(async () => {
    setStatus("syncing");
    setError(null);
    try {
      const message = await onSync();
      if (message) {
        haptic("error");
        setError(message);
        setStatus("error");
      } else {
        setStatus("synced");
        haptic("success");
      }
    } catch (err) {
      haptic("error");
      setError(
        err instanceof Error ? err.message : "Could not sync to watch.",
      );
      setStatus("error");
    }
  }, [onSync]);

  const cardBg = isDark ? "#141414" : theme.group;
  const cardBorder = isDark ? "#262626" : theme.sheetBorder;

  const statusColor =
    status === "synced"
      ? Colors.status.success
      : status === "error"
        ? theme.dangerInk
        : theme.amberInk;

  const statusBg =
    status === "synced"
      ? Colors.status.success + "1A"
      : status === "error"
        ? Colors.status.danger + "1A"
        : theme.group;

  const statusTitle =
    status === "syncing"
      ? "Syncing to watch..."
      : status === "synced"
        ? "Synced to watch"
        : status === "error"
          ? "Sync failed"
          : "Ready to sync";

  const statusSubtitle =
    status === "syncing"
      ? "Sending your classes and mess menu"
      : status === "synced"
        ? lastSyncedAt
          ? `Updated ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
          : "Your watch is up to date"
        : status === "error"
          ? (error ?? "Check that your watch is connected")
          : lastSyncedAt
            ? `Last synced ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
            : "Tap below to send your schedule to your watch";

  const primaryTitle =
    status === "error"
      ? "Retry sync"
      : status === "synced"
        ? "Sync again"
        : "Sync to watch";

  return (
    <PopupSheet title="Watch sync" icon="watch-outline" onClose={onClose}>
      <View className="gap-3 pb-4">
        <View
          className="flex-row items-center gap-3.5 rounded-2xl border px-4 py-3.5"
          style={{ backgroundColor: statusBg, borderColor: statusColor + "33" }}
        >
          <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: statusColor + "22" }}>
            {status === "syncing" ? (
              <ActivityIndicator size="small" color={statusColor} />
            ) : (
              <Ionicons
                name={
                  status === "synced"
                    ? "checkmark-circle"
                    : status === "error"
                      ? "alert-circle"
                      : "watch-outline"
                }
                size={22}
                color={statusColor}
              />
            )}
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="text-[15px] font-semibold" style={{ color: theme.text }}>
              {statusTitle}
            </Text>
            <Text className="text-[13px]" style={{ color: status === "error" ? theme.dangerInk : theme.textSecondary }}>
              {statusSubtitle}
            </Text>
          </View>
        </View>

        <View
          className="overflow-hidden rounded-2xl border"
          style={{ backgroundColor: cardBg, borderColor: cardBorder }}
        >
          <View className="flex-row items-center gap-3 px-4 py-3">
            <Ionicons name="calendar-outline" size={19} color={theme.amberInk} />
            <View className="flex-1">
              <Text className="text-[14px] font-medium" style={{ color: theme.text }}>
                Timetable
              </Text>
              <Text className="text-[12px]" style={{ color: theme.textSecondary }}>
                {accountSlotCount > 0
                  ? `${accountSlotCount} class${accountSlotCount === 1 ? "" : "es"}`
                  : "No confirmed classes yet"}
              </Text>
            </View>
            {status === "synced" && accountSlotCount > 0 && (
              <Ionicons name="checkmark" size={18} color={Colors.status.success} />
            )}
          </View>

          <View className="mx-4 h-px" style={{ backgroundColor: cardBorder }} />

          <View className="flex-row items-center gap-3 px-4 py-3">
            <Ionicons name="restaurant-outline" size={19} color={theme.amberInk} />
            <View className="flex-1">
              <Text className="text-[14px] font-medium" style={{ color: theme.text }}>
                Mess menu
              </Text>
              <Text className="text-[12px]" style={{ color: theme.textSecondary }}>
                {messDayCount} days
              </Text>
            </View>
            {status === "synced" && (
              <Ionicons name="checkmark" size={18} color={Colors.status.success} />
            )}
          </View>
        </View>
      </View>

      <View className="gap-2">
        <Button
          loading={status === "syncing"}
          title={primaryTitle}
          onPress={runSync}
        />
        {status === "synced" && (
          <Button variant="secondary" title="Done" onPress={onClose} />
        )}
      </View>
    </PopupSheet>
  );
}
