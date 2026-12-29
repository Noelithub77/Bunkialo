import { IconTile } from "@/components/ui/icon-tile";
import { Colors } from "@/constants/theme";
import { useCarouselGesture } from "@/hooks/use-carousel-gesture";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useRowSwipe } from "@/hooks/use-row-swipe";
import { missedLook, type MissedState } from "@/utils/missed-class";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { useState, type ComponentProps, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, { Extrapolation, interpolate, useAnimatedStyle, withTiming, type SharedValue } from "react-native-reanimated";

/** How far a row slides, and how far a finger moves before letting go counts. */
const REACH = 142;
const COMMIT = 96;

type Action = { icon: ComponentProps<typeof Ionicons>["name"]; label: string; color: string };

/** What a slide does. It comes in from the edge together with the row. */
function SlideAction({ side, action, x }: { side: "left" | "right"; action: Action; x: SharedValue<number> }) {
  const ink = useColorScheme() === "dark" ? Colors.black : Colors.white;
  const from = side === "left" ? 1 : -1;
  // At rest it stays inside the row, or a browser would scroll the row sideways to reach it.
  const enter = useAnimatedStyle(() => {
    const moved = x.value * from;
    return moved > 0 ? { opacity: 1, transform: [{ translateX: from * (moved - REACH) }] } : { opacity: 0, transform: [{ translateX: 0 }] };
  });
  const badge = useAnimatedStyle(() => ({ transform: [{ scale: withTiming(x.value * from >= COMMIT ? 1 : 0.8, { duration: 140 }) }] }));
  return (
    <Animated.View
      pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[{ position: "absolute", top: 0, bottom: 0, [side]: 0, width: REACH, paddingHorizontal: 12, gap: 8, alignItems: "center", flexDirection: side === "left" ? "row" : "row-reverse" }, enter]}
    >
      <Animated.View style={[{ width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: action.color }, badge]}>
        <Ionicons name={action.icon} size={17} color={ink} />
      </Animated.View>
      <Text className="shrink text-[13px] font-semibold" numberOfLines={1} style={{ color: action.color }}>{action.label}</Text>
    </Animated.View>
  );
}

/** The colour that spreads from the edge while a row slides. */
function SlideGlow({ side, color, x }: { side: "left" | "right"; color: string; x: SharedValue<number> }) {
  const from = side === "left" ? 1 : -1;
  const style = useAnimatedStyle(() => ({ opacity: interpolate(x.value * from, [0, COMMIT], [0, 1], Extrapolation.CLAMP) }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }, style]}>
      <LinearGradient
        colors={[`${color}47`, `${color}00`]} locations={[0, 0.65]}
        start={{ x: side === "left" ? 0 : 1, y: 0 }} end={{ x: side === "left" ? 1 : 0, y: 0 }} style={{ flex: 1 }}
      />
    </Animated.View>
  );
}

/** One missed class. Slide or tap to mark it present or duty leave, and the same way again to undo. */
export function MissedClassRow({ state, title, time, dot, hasNote = false, onPresent, onDutyLeave, onUndo, children }: {
  state: MissedState;
  title: string;
  time?: string | null;
  /** The course colour, where a list mixes courses. It sits beside the time, under the name. */
  dot?: string;
  hasNote?: boolean;
  onPresent: () => void;
  onDutyLeave: () => void;
  onUndo: () => void;
  /** Shown under the row after a tap. */
  children?: ReactNode;
}) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const [open, setOpen] = useState(false);

  const look = missedLook(state, isDark);
  const undo: Action = { icon: "arrow-undo", label: "Undo", color: isDark ? Colors.gray[300] : Colors.gray[600] };
  const present: Action = state === "present" ? undo : { ...missedLook("present", isDark), label: "Present" };
  const dutyLeave: Action = state === "duty-leave" ? undo : { ...missedLook("duty-leave", isDark), label: "Duty leave" };
  const markPresent = state === "present" ? onUndo : onPresent;
  const markDutyLeave = state === "duty-leave" ? onUndo : onDutyLeave;

  // A slide that starts here moves the row, not the tab behind it.
  const { touchHandlers } = useCarouselGesture();
  const { translateX, panGesture } = useRowSwipe({ width: REACH, threshold: COMMIT, onLeft: markPresent, onRight: markDutyLeave });
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: translateX.value }] }));

  return (
    <View className="overflow-hidden" {...touchHandlers}>
      <SlideGlow side="left" color={dutyLeave.color} x={translateX} />
      <SlideGlow side="right" color={present.color} x={translateX} />
      <SlideAction side="left" action={dutyLeave} x={translateX} />
      <SlideAction side="right" action={present} x={translateX} />
      <GestureDetector gesture={panGesture}>
        <Animated.View style={slide}>
          <Pressable
            accessibilityRole={children ? "button" : undefined} accessibilityState={children ? { expanded: open } : undefined}
            accessibilityLabel={[title, time, look.label].filter(Boolean).join(", ")}
            disabled={!children}
            onPress={() => {
              // In a browser, letting go of a slide also counts as a press.
              if (Math.abs(translateX.get()) < 4) setOpen((current) => !current);
            }}
            className="flex-row items-center gap-3 py-2.5 pl-3.5 pr-2"
          >
            <IconTile icon={look.icon} color={look.color} />
            <View className="flex-1 gap-0.5">
              <View className="flex-row items-center gap-2">
                <Text className="shrink text-[15px] font-medium" numberOfLines={1} style={{ color: theme.text }}>{title}</Text>
                {hasNote && !open && <Ionicons accessibilityLabel="Has a note" name="chatbubble-outline" size={13} color={theme.textSecondary} />}
              </View>
              {dot && (
                <View className="flex-row items-center gap-2">
                  <View className="h-[7px] w-[7px] rounded-full" style={{ backgroundColor: dot }} />
                  {time && <Text className="text-[13px]" style={{ color: theme.textSecondary }}>{time}</Text>}
                </View>
              )}
            </View>
            {time && !dot && <Text className="text-[13px]" style={{ color: theme.textSecondary }}>{time}</Text>}
            <View className="w-14 flex-row justify-end">
              {state === "missed" ? (
                ([["chevron-back", "Mark present", present.color, onPresent], ["chevron-forward", "Mark duty leave", dutyLeave.color, onDutyLeave]] as const).map(([icon, label, color, press]) => (
                  <Pressable key={icon} accessibilityRole="button" accessibilityLabel={label} onPress={press} hitSlop={{ top: 8, bottom: 8 }} className="h-9 w-7 items-center justify-center active:opacity-50">
                    <Ionicons name={icon} size={17} color={color} />
                  </Pressable>
                ))
              ) : (
                <Pressable accessibilityRole="button" accessibilityLabel="Undo" onPress={onUndo} hitSlop={8} className="h-9 w-9 items-center justify-center active:opacity-50">
                  <Ionicons name="arrow-undo-outline" size={17} color={theme.textSecondary} />
                </Pressable>
              )}
            </View>
          </Pressable>
        </Animated.View>
      </GestureDetector>
      {open && children && <View className="gap-2 px-3.5 pb-3.5">{children}</View>}
    </View>
  );
}
