import { useRowSwipe } from "@/hooks/use-row-swipe";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { getBaseUrl } from "@/services/baseurl";
import { useAuthStore } from "@/stores/auth-store";
import type { BunkRecord } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Linking from "expo-linking";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";

// parse date for display
const formatDate = (dateStr: string): string => {
  const match = dateStr.match(/(\w{3})\s+(\d{1,2})\s+(\w{3})/);
  if (match) return `${match[2]} ${match[3]}`;
  return dateStr.slice(0, 15);
};

interface SwipeableBunkItemProps {
  bunk: BunkRecord;
  attendanceModuleId: string | null;
  onMarkDL: () => void;
  onRemoveDL: () => void;
  onMarkPresent: () => void;
  onRemovePresent: () => void;
  onUpdateNote: (note: string) => void;
}

const ACTION_OPACITY_THRESHOLD = 20;
// Animated views take no class names here, so theirs are plain styles.
const ACTION = { position: "absolute", top: 0, bottom: 0, width: 80, justifyContent: "center" } as const;

export function SwipeableBunkItem({
  bunk,
  attendanceModuleId,
  onMarkDL,
  onRemoveDL,
  onMarkPresent,
  onRemovePresent,
  onUpdateNote,
}: SwipeableBunkItemProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const [showNote, setShowNote] = useState(false);
  const [noteText, setNoteText] = useState(bunk.note);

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
    onLeft: bunk.isMarkedPresent ? onRemovePresent : onMarkPresent,
    onRight: bunk.isDutyLeave ? onRemoveDL : onMarkDL,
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

  // determine item state styling
  const isPresent = bunk.isMarkedPresent;
  const isDL = bunk.isDutyLeave;
  const itemOpacity = isPresent ? 0.5 : 1;

  return (
    <View className="border-b" style={{ borderBottomColor: theme.border }}>
      {/* left action (present) - revealed on swipe left */}
      <Animated.View
        style={[ACTION, { right: 0, paddingRight: 8 }, leftActionStyle]}
      >
        <View
          className="flex-row items-center justify-center gap-2 rounded-full px-3 py-2"
          style={{
            backgroundColor: isPresent
              ? Colors.gray[600]
              : Colors.status.success,
          }}
        >
          <Ionicons
            name={isPresent ? "close" : "checkmark"}
            size={20}
            color={Colors.white}
          />
          <Text className="text-xs font-semibold text-white">
            {isPresent ? "Undo" : "Present"}
          </Text>
        </View>
      </Animated.View>

      {/* right action (duty leave) - revealed on swipe right */}
      <Animated.View
        style={[ACTION, { left: 0, paddingLeft: 8 }, rightActionStyle]}
      >
        <View
          className="flex-row items-center justify-center gap-2 rounded-full px-3 py-2"
          style={{
            backgroundColor: isDL ? Colors.gray[600] : Colors.status.info,
          }}
        >
          <Ionicons
            name={isDL ? "close" : "briefcase"}
            size={20}
            color={Colors.white}
          />
          <Text className="text-xs font-semibold text-white">
            {isDL ? "Undo" : "DL"}
          </Text>
        </View>
      </Animated.View>

      {/* main content */}
      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[{ backgroundColor: theme.background, paddingVertical: 12 }, animatedStyle]}
        >
          <Pressable
            onPress={() => setShowNote(!showNote)}
            style={{ opacity: itemOpacity }}
          >
            <View className="flex-row items-center gap-3">
              <View
                accessibilityLabel={isPresent ? "Present" : isDL ? "Duty leave" : "Absent"}
                className="min-w-[56px] items-center rounded-full px-2 py-0.5"
                style={{ backgroundColor: isPresent ? Colors.status.success : isDL ? Colors.status.info : Colors.status.danger }}
              >
                <Text className="text-[10px] font-semibold text-white">
                  {isPresent ? "Present" : isDL ? "DL" : "Absent"}
                </Text>
              </View>

              {/* date + time */}
              <View className="flex-1">
                <Text
                  className="text-sm font-semibold"
                  style={{
                    color: theme.text,
                    textDecorationLine: isPresent ? "line-through" : "none",
                  }}
                >
                  {formatDate(bunk.date)}
                </Text>
                {bunk.timeSlot && (
                  <Text
                    className="text-[12px]"
                    style={{ color: theme.textSecondary }}
                  >
                    {bunk.timeSlot}
                  </Text>
                )}
              </View>

              {bunk.source === "user" && (
                <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: theme.backgroundSecondary }}>
                  <Text className="text-[10px] font-medium" style={{ color: theme.textSecondary }}>Manual</Text>
                </View>
              )}

              {/* note indicator */}
              {(bunk.note || bunk.presenceNote || bunk.dutyLeaveNote) &&
                !showNote && (
                  <View className="ml-auto">
                    <Ionicons
                      name="chatbubble"
                      size={14}
                      color={Colors.status.info}
                    />
                  </View>
                )}

              {/* Open in LMS button */}
              {attendanceModuleId && (
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    handleOpenLms();
                  }}
                  className="ml-2 rounded-full p-2"
                  hitSlop={8}
                >
                  <Ionicons
                    name="open-outline"
                    size={16}
                    color={theme.textSecondary}
                  />
                </Pressable>
              )}

              {/* swipe hints, which keep their space on marked items so rows line up */}
              <View className="ml-2 flex-row items-center gap-1" style={{ opacity: isPresent || isDL ? 0 : 1 }}>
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
            </View>
          </Pressable>

          {/* expanded note section */}
          {showNote && (
            <View className="mt-3 gap-2">
              {isPresent && bunk.presenceNote && (
                <Text
                  className="text-sm font-semibold"
                  style={{ color: Colors.status.success }}
                >
                  Present: {bunk.presenceNote}
                </Text>
              )}
              {isDL && bunk.dutyLeaveNote && (
                <Text
                  className="text-sm font-semibold"
                  style={{ color: Colors.status.info }}
                >
                  DL: {bunk.dutyLeaveNote}
                </Text>
              )}
              {bunk.note && (
                <Text
                  className="text-sm"
                  style={{ color: theme.textSecondary }}
                >
                  Note: {bunk.note}
                </Text>
              )}
              <TextInput
                className="border rounded-sm py-3 px-4 text-sm"
                style={{
                  borderColor: theme.border,
                  color: theme.text,
                }}
                placeholder="Add note..."
                placeholderTextColor={theme.textSecondary}
                value={noteText}
                onChangeText={setNoteText}
                onBlur={() => onUpdateNote(noteText)}
                multiline
              />
            </View>
          )}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
