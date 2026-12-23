import { useRowSwipe } from "@/hooks/use-row-swipe";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { getBaseUrl } from "@/services/baseurl";
import { useAuthStore } from "@/stores/auth-store";
import type { AttendanceRecord, AttendanceStatus } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Linking from "expo-linking";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";

interface SwipeableAttendanceSlotProps {
  title: string;
  record: AttendanceRecord;
  timeSlot: string | null;
  courseColor?: string;
  isDutyLeave?: boolean;
  isMarkedPresent?: boolean;
  attendanceModuleId: string | null;
  onMarkPresent: () => void;
  onMarkDL: () => void;
}

const ACTION_OPACITY_THRESHOLD = 20;
// Animated views take no class names here, so theirs are plain styles.
const ACTION = { position: "absolute", top: 0, bottom: 0, width: 80 } as const;
type IoniconName = keyof typeof Ionicons.glyphMap;

// status colors
const getStatusColor = (status: AttendanceStatus): string => {
  switch (status) {
    case "Present":
      return Colors.status.success;
    case "Absent":
      return Colors.status.danger;
    case "Late":
      return Colors.status.warning;
    case "Excused":
      return Colors.status.info;
    case "Duty Leave":
      return Colors.status.info;
    case "Unknown":
      return Colors.status.unknown;
  }
};

const getStatusIcon = (status: AttendanceStatus): IoniconName => {
  switch (status) {
    case "Present":
      return "checkmark";
    case "Absent":
      return "close";
    case "Late":
      return "time";
    case "Excused":
      return "document-text";
    case "Duty Leave":
      return "shield-checkmark";
    case "Unknown":
      return "help";
  }
};

export function SwipeableAttendanceSlot({
  title,
  record,
  timeSlot,
  courseColor,
  isDutyLeave = false,
  isMarkedPresent = false,
  attendanceModuleId,
  onMarkPresent,
  onMarkDL,
}: SwipeableAttendanceSlotProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const [isExpanded, setIsExpanded] = useState(false);

  const handleOpenLms = () => {
    if (attendanceModuleId) {
      const username = useAuthStore.getState().username;
      const url = `${getBaseUrl(username || undefined)}/mod/attendance/view.php?id=${attendanceModuleId}`;
      Linking.openURL(url);
    }
  };

  const { translateX, panGesture } = useRowSwipe({
    width: 80,
    threshold: 80,
    onLeft: onMarkPresent,
    onRight: onMarkDL,
  });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const leftActionStyle = useAnimatedStyle(() => ({
    opacity: withTiming(translateX.value < -ACTION_OPACITY_THRESHOLD ? 1 : 0, {
      duration: 150,
    }),
  }));

  const rightActionStyle = useAnimatedStyle(() => ({
    opacity: withTiming(translateX.value > ACTION_OPACITY_THRESHOLD ? 1 : 0, {
      duration: 150,
    }),
  }));

  const statusColor = getStatusColor(record.status);
  const statusIcon = getStatusIcon(record.status);
  const isAbsent = record.status === "Absent";

  // left action: Present or Undo Present
  const leftActionLabel = isMarkedPresent ? "Undo" : "Present";
  const leftActionIcon = isMarkedPresent ? "close" : "checkmark";
  const leftActionColor = isMarkedPresent
    ? Colors.gray[600]
    : Colors.status.success;

  const rightActionLabel = isDutyLeave ? "Undo" : "DL";
  const rightActionIcon = isDutyLeave ? "close" : "briefcase";
  const rightActionColor = isDutyLeave ? Colors.gray[600] : Colors.status.info;
  const itemOpacity = isMarkedPresent ? 0.5 : 1;

  return (
    <View className="relative overflow-hidden border-b" style={{ borderBottomColor: theme.border }}>
      {/* left action (mark present) */}
      <Animated.View
        style={[ACTION, { right: 0 }, leftActionStyle]}
      >
        <View
          className="h-full w-20 items-center justify-center gap-0.5"
          style={{ backgroundColor: leftActionColor }}
        >
          <Ionicons name={leftActionIcon} size={20} color={Colors.white} />
          <Text className="text-[10px] font-semibold text-white">
            {leftActionLabel}
          </Text>
        </View>
      </Animated.View>

      {/* right action (duty leave) */}
      <Animated.View
        style={[ACTION, { left: 0 }, rightActionStyle]}
      >
        <View
          className="h-full w-20 items-center justify-center gap-0.5"
          style={{ backgroundColor: rightActionColor }}
        >
          <Ionicons name={rightActionIcon} size={20} color={Colors.white} />
          <Text className="text-[10px] font-semibold text-white">
            {rightActionLabel}
          </Text>
        </View>
      </Animated.View>

      {/* main content */}
      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[{ backgroundColor: theme.background, paddingVertical: 11 }, animatedStyle]}
        >
          <Pressable
            onPress={() => setIsExpanded(!isExpanded)}
            style={{ opacity: itemOpacity }}
          >
            <View className="flex-row items-center gap-2">
              {/* course color bar */}
              {courseColor && (
                <View
                  className="h-8 w-[3px] rounded-[2px]"
                  style={{ backgroundColor: courseColor }}
                />
              )}

              {/* time slot */}
              <View className="flex-1">
                <Text className="text-[15px] font-semibold" numberOfLines={1} style={{ color: theme.text }}>
                  {title}
                </Text>
                <Text
                  className="text-[13px]"
                  style={{ color: theme.textSecondary }}
                  numberOfLines={1}
                >
                  {timeSlot || record.description}
                </Text>
              </View>

              {/* status badge */}
              <View
                className="flex-row items-center gap-[3px] rounded-full px-2 py-1"
                style={{ backgroundColor: statusColor }}
              >
                <Ionicons
                  name={statusIcon}
                  size={12}
                  color={Colors.white}
                />
                <Text className="text-[10px] font-semibold text-white">
                  {record.status.charAt(0)}
                </Text>
              </View>

              {/* DL badge */}
              {isDutyLeave && (
                <View
                  className="flex-row items-center gap-[3px] rounded-full px-2 py-1"
                  style={{ backgroundColor: Colors.status.info }}
                >
                  <Ionicons name="briefcase" size={10} color={Colors.white} />
                  <Text className="text-[10px] font-semibold text-white">DL</Text>
                </View>
              )}

              {/* Present badge */}
              {isMarkedPresent && (
                <View
                  className="flex-row items-center gap-[3px] rounded-full px-2 py-1"
                  style={{ backgroundColor: Colors.status.success }}
                >
                  <Ionicons name="checkmark" size={10} color={Colors.white} />
                  <Text className="text-[10px] font-semibold text-white">P</Text>
                </View>
              )}

              {/* Open in LMS button */}
              {attendanceModuleId && (
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    handleOpenLms();
                  }}
                  className="p-1"
                  hitSlop={8}
                >
                  <Ionicons
                    name="open-outline"
                    size={16}
                    color={theme.textSecondary}
                  />
                </Pressable>
              )}

              {/* swipe hints */}
              {isAbsent && (
                <View className="flex-row items-center gap-0.5 opacity-40">
                  <Ionicons
                    name="chevron-back"
                    size={12}
                    color={Colors.status.success}
                  />
                  <Ionicons
                    name="chevron-forward"
                    size={12}
                    color={Colors.status.info}
                  />
                </View>
              )}
            </View>
          </Pressable>

          {/* expanded details */}
          {isExpanded && record.remarks && (
            <View className="mt-2 pl-4">
              <Text
                className="text-[12px] italic"
                style={{ color: theme.textSecondary }}
              >
                {record.remarks}
              </Text>
            </View>
          )}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
