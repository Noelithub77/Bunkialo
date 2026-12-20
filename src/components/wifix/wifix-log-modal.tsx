import { PopupSheet, SheetIconButton } from "@/components/ui/popup-sheet";
import { Colors, Radius } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useWifixLogStore } from "@/stores/wifix-log-store";
import type { DashboardLog } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ScrollView, Text, View } from "react-native";

type WifixLogModalProps = {
  visible: boolean;
  onClose: () => void;
};

const formatLogTime = (timestamp: number): string => {
  const date = new Date(timestamp);
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

const getLogIcon = (
  type: DashboardLog["type"],
): keyof typeof Ionicons.glyphMap => {
  switch (type) {
    case "success":
      return "checkmark-circle";
    case "error":
      return "alert-circle";
    default:
      return "information-circle";
  }
};

const getLogColor = (type: DashboardLog["type"]): string => {
  switch (type) {
    case "success":
      return Colors.status.success;
    case "error":
      return Colors.status.danger;
    default:
      return Colors.status.info;
  }
};

export const WifixLogModal = ({ visible, onClose }: WifixLogModalProps) => {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const { logs, clearLogs } = useWifixLogStore();

  return (
    <PopupSheet
      visible={visible}
      onClose={onClose}
      title="WiFix logs"
      icon="wifi-outline"
      action={logs.length > 0 && (
        <SheetIconButton icon="trash-outline" label="Clear logs" onPress={clearLogs} />
      )}
    >
      <ScrollView
        contentContainerClassName="gap-2 pb-2"
        showsVerticalScrollIndicator={false}
      >
        {logs.length === 0 ? (
          <View className="flex-1 items-center justify-center gap-4 py-10">
            <Ionicons
              name="document-text-outline"
              size={48}
              color={theme.textSecondary}
            />
            <Text
              className="text-base font-medium"
              style={{ color: theme.textSecondary }}
            >
              No logs yet
            </Text>
            <Text
              className="text-center text-sm opacity-70"
              style={{ color: theme.textSecondary }}
            >
              WiFix function logs will appear here
            </Text>
          </View>
        ) : (
          logs.map((log) => (
            <View
              key={log.id}
              className="p-4"
              style={{
                borderColor: theme.border,
                borderWidth: 1,
                borderRadius: Radius.md,
                backgroundColor: theme.group,
              }}
            >
              <View className="mb-1 flex-row items-center gap-2">
                <Ionicons
                  name={getLogIcon(log.type)}
                  size={16}
                  color={getLogColor(log.type)}
                />
                <Text
                  className="text-[12px] font-medium opacity-70"
                  style={{ color: getLogColor(log.type) }}
                >
                  {formatLogTime(log.timestamp)}
                </Text>
                <View
                  className="ml-auto px-2 py-[2px]"
                  style={{
                    borderRadius: Radius.full,
                    backgroundColor: `${getLogColor(log.type)}22`,
                  }}
                >
                  <Text
                    className="text-[10px] font-semibold tracking-[0.5px]"
                    style={{ color: getLogColor(log.type) }}
                  >
                    {log.type}
                  </Text>
                </View>
              </View>
              <Text className="text-sm leading-5" style={{ color: theme.text }}>
                {log.message}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </PopupSheet>
  );
};
