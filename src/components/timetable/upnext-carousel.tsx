import { CardGlow } from "@/components/ui/card-glow";
import { ClassDetails, LabBadge } from "./class-details";
import { timetableColor } from "@/utils/course-color";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useBunkStore } from "@/stores/bunk-store";
import { useCarouselGesture } from "@/hooks/use-carousel-gesture";
import {
  formatTimeDisplay,
  getDayName,
  getNearbySlots,
} from "@/stores/timetable-store";
import type { TimetableSlot } from "@/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type LayoutChangeEvent,
  Text,
  View,
} from "react-native";
import { FlatList } from "react-native-gesture-handler";

interface UpNextCarouselProps {
  now: Date;
  slots: TimetableSlot[];
}

const CARD_SPACING = 6;
const DEFAULT_CAROUSEL_WIDTH = 360;

const CardSeparator = () => <View style={{ width: CARD_SPACING }} />;

export function UpNextCarousel({ slots, now }: UpNextCarouselProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const bunkCourses = useBunkStore((state) => state.courses);
  const flatListRef = useRef<FlatList>(null);
  const carouselGesture = useCarouselGesture();
  const [activeIndex, setActiveIndex] = useState(0);
  const [carouselWidth, setCarouselWidth] = useState(DEFAULT_CAROUSEL_WIDTH);
  const activeIndexRef = useRef(activeIndex);

  const nearbySlots = useMemo(() => getNearbySlots(slots, now), [slots, now]);
  const cardWidth = nearbySlots.length === 1
    ? carouselWidth
    : Math.round(carouselWidth * 0.87);
  const sideSpacing = useMemo(
    () => Math.max(0, (carouselWidth - cardWidth) / 2),
    [carouselWidth, cardWidth],
  );
  const snapInterval = cardWidth + CARD_SPACING;

  const getCourseColor = (courseId: string): string => {
    const course = bunkCourses.find((c) => c.courseId === courseId);
    return timetableColor(courseId, course?.config?.color);
  };

  const currentDay = now.getDay();
  const currentTime = `${now.getHours().toString().padStart(2, "0")}:${now
    .getMinutes()
    .toString()
    .padStart(2, "0")}`;

  // Nearby slots start with the current or next class, sorted by start time.
  const viewabilityConfig = useMemo(() => ({
    itemVisiblePercentThreshold: 50,
    minimumViewTime: 50,
  }), []);

  const snapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSnapTimer = useCallback(() => {
    if (snapTimerRef.current) {
      clearTimeout(snapTimerRef.current);
      snapTimerRef.current = null;
    }
  }, []);

  const resetSnapTimer = useCallback(() => {
    clearSnapTimer();
    if (activeIndexRef.current === 0) return;
    snapTimerRef.current = setTimeout(() => {
      flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    }, 2000);
  }, [clearSnapTimer]);

  useEffect(() => clearSnapTimer, [clearSnapTimer, nearbySlots[0]?.id]);

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
      if (viewableItems.length > 0) {
        const newIndex = viewableItems[0].index ?? 0;
        if (newIndex !== activeIndexRef.current) {
          activeIndexRef.current = newIndex;
          setActiveIndex(newIndex);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          resetSnapTimer();
        }
      }
    },
    [resetSnapTimer],
  );

  const handleCarouselLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextWidth = event.nativeEvent.layout.width;
      if (nextWidth > 0 && Math.abs(nextWidth - carouselWidth) > 1) {
        setCarouselWidth(nextWidth);
      }
    },
    [carouselWidth],
  );

  if (nearbySlots.length === 0) {
    return (
      <View
        className="items-center justify-center rounded-2xl px-8 py-8 gap-2"
        style={{ backgroundColor: theme.background }}
      >
        <Ionicons name="moon-outline" size={32} color={theme.textSecondary} />
        <Text className="text-sm" style={{ color: theme.textSecondary }}>
          No classes scheduled
        </Text>
      </View>
    );
  }

  const renderCard = ({
    item,
    index,
  }: {
    item: TimetableSlot;
    index: number;
  }) => {
    const courseColor = getCourseColor(item.courseId);
    const isCurrentlyActive =
      item.dayOfWeek === currentDay &&
      currentTime >= item.startTime &&
      currentTime < item.endTime;
    const isNextClass = index === 0 && !isCurrentlyActive;
    const isFutureClass = !isCurrentlyActive && !isNextClass;
    const isActive = index === activeIndex;

    // day label logic
    const slotDay = item.dayOfWeek;
    const isToday = slotDay === currentDay;
    const dayLabel = isToday ? "Today" : getDayName(slotDay, false);

    // determine status color and text
    let statusColor = courseColor;
    let statusText = dayLabel;
    let borderColor: string | undefined;

    if (isCurrentlyActive) {
      statusColor = Colors.status.success;
      statusText = "Now";
      borderColor = isDark
        ? Colors.status.success + "BF"
        : Colors.status.success + "8F";
    } else if (isNextClass) {
      statusColor = isDark ? Colors.courseColors[6] : Colors.status.unknown;
      statusText = "Next";
      borderColor = isDark ? Colors.status.unknown + "B8" : Colors.status.unknown;
    }

    return (
      <View className="py-0.5" style={{ width: cardWidth }}>
        <View
          className="relative overflow-hidden rounded-[22px]"
          style={[
            !isActive && { opacity: 0.7, transform: [{ scale: 0.95 }] },
            {
              backgroundColor: theme.background,
              borderColor:
                borderColor ??
                (isDark ? courseColor + "4A" : courseColor + "3A"),
              borderWidth: 1,
            },
            isFutureClass && !isActive && { opacity: 0.62 },
          ]}
        >
          {isDark ? (
            <CardGlow color={courseColor} />
          ) : (
            <LinearGradient
              colors={isCurrentlyActive
                ? [Colors.status.success + "26", Colors.white]
                : [courseColor + "45", courseColor + "18", Colors.white]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ position: "absolute", inset: 0 }}
            />
          )}
          <View className="min-h-[148px] justify-center px-5 py-[18px]">
            {/* status row */}
            <View className="flex-row items-center gap-1">
              <View
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: statusColor }}
              />
              <Text
                className="text-xs font-semibold"
                style={{ color: statusColor, letterSpacing: 0.3 }}
              >
                {statusText}
              </Text>
            </View>

            {/* course name */}
            <View className="mt-2 flex-row items-start gap-2">
              <Text
                className="flex-1 text-[21px] font-semibold leading-[26px]"
                style={{ color: theme.text }}
              >
                {item.courseName}
              </Text>
              {item.sessionType === "lab" && <LabBadge />}
            </View>

            {/* time */}
            <View className="mt-2 flex-row items-center gap-1">
              <Ionicons
                name="time-outline"
                size={14}
                color={theme.textSecondary}
              />
              <Text
                className="text-sm font-medium"
                style={{ color: theme.text }}
              >
                {formatTimeDisplay(item.startTime)} -{" "}
                {formatTimeDisplay(item.endTime)}
              </Text>
            </View>

            <ClassDetails slot={item} />
          </View>
        </View>
      </View>
    );
  };

  return (
    <View className="w-full items-center" onLayout={handleCarouselLayout}>
      <FlatList
        key={nearbySlots[0].id}
        ref={flatListRef}
        data={nearbySlots}
        renderItem={renderCard}
        keyExtractor={(item, index) => `${item.id}-${index}`}
        horizontal
        directionalLockEnabled
        nestedScrollEnabled
        scrollEventThrottle={16}
        showsHorizontalScrollIndicator={false}
        snapToInterval={snapInterval}
        snapToAlignment="start"
        decelerationRate="fast"
        contentContainerStyle={{
          paddingHorizontal: sideSpacing,
        }}
        ItemSeparatorComponent={CardSeparator}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        getItemLayout={(_, index) => ({
          length: snapInterval,
          offset: snapInterval * index,
          index,
        })}
        {...carouselGesture}
        onScrollBeginDrag={clearSnapTimer}
        onScrollEndDrag={carouselGesture.onTouchEnd}
        onMomentumScrollEnd={resetSnapTimer}
      />

      {nearbySlots.length > 1 && (
        <View className="mt-2 flex-row justify-center gap-1.5">
          {nearbySlots.map((_, index) => (
            <View
              key={index}
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor:
                  index === activeIndex ? theme.text : theme.border,
              }}
            />
          ))}
        </View>
      )}
    </View>
  );
}
