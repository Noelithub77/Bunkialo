import { CardGlow } from "@/components/ui/card-glow";
import { Colors } from "@/constants/theme";
import {
  MEAL_COLORS,
  getNearbyMeals,
  type Meal,
  type MealType,
} from "@/data/mess";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useCarouselGesture } from "@/hooks/use-carousel-gesture";
import Ionicons from "@expo/vector-icons/Ionicons";
import { haptic } from "@/utils/haptics";
import { MEAL_ICONS, MealItems } from "./meal-card";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  type LayoutChangeEvent,
  Pressable,
  Text,
  View,
} from "react-native";
import { FlatList } from "react-native-gesture-handler";

const CARD_SPACING = 8;
const DEFAULT_CAROUSEL_WIDTH = 360;

const viewabilityConfig = { itemVisiblePercentThreshold: 50, minimumViewTime: 50 };
const CardSeparator = () => <View style={{ width: CARD_SPACING }} />;

export function MealCarousel({ now }: { now: Date }) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const flatListRef = useRef<FlatList>(null);
  const { touchHandlers, beginDrag, finishDrag, cardChanged } = useCarouselGesture();
  const { meals, initialIndex } = getNearbyMeals(now);
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [expandedMeal, setExpandedMeal] = useState<MealType | null>(null);
  const [carouselWidth, setCarouselWidth] = useState<number | null>(null);
  const [isInitialPositioned, setIsInitialPositioned] = useState(false);

  const measuredWidth = carouselWidth ?? DEFAULT_CAROUSEL_WIDTH;
  const cardWidth = Math.max(220, Math.round(measuredWidth * 0.65));
  const sideSpacing = Math.max(0, (measuredWidth - cardWidth) / 2);
  const snapInterval = cardWidth + CARD_SPACING;

  const activeIndexRef = useRef(activeIndex);
  const hasInitialScrolledRef = useRef(false);
  const initialIndexRef = useRef(initialIndex);
  const currentTime = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;

  // snap back after 2s inactivity
  const snapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetSnapTimer = useCallback(() => {
    if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
    snapTimerRef.current = setTimeout(() => {
      finishDrag();
      flatListRef.current?.scrollToIndex({
        index: initialIndexRef.current,
        animated: true,
      });
    }, 2000);
  }, [finishDrag]);

  const clearSnapTimer = useCallback(() => {
    if (snapTimerRef.current) {
      clearTimeout(snapTimerRef.current);
      snapTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearSnapTimer();
    };
  }, [clearSnapTimer]);

  useEffect(() => {
    initialIndexRef.current = initialIndex;
    hasInitialScrolledRef.current = false;
    const timer = setTimeout(() => {
      hasInitialScrolledRef.current = true;
    }, 500);
    return () => clearTimeout(timer);
  }, [initialIndex]);

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
      if (viewableItems.length > 0) {
        const newIndex = viewableItems[0].index ?? 0;
        if (newIndex !== activeIndexRef.current) {
          activeIndexRef.current = newIndex;
          setActiveIndex(newIndex);
          cardChanged();
          if (hasInitialScrolledRef.current) {
            resetSnapTimer();
          }
        }
      }
    },
    [resetSnapTimer, setActiveIndex, cardChanged],
  );

  const handleCarouselLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextWidth = event.nativeEvent.layout.width;
      if (
        nextWidth > 0 &&
        (carouselWidth === null || Math.abs(nextWidth - carouselWidth) > 1)
      ) {
        setCarouselWidth(nextWidth);
        setIsInitialPositioned(false);
      }
    },
    [carouselWidth, setCarouselWidth, setIsInitialPositioned],
  );

  useEffect(() => {
    if (carouselWidth === null) return;

    const frame = requestAnimationFrame(() => {
      activeIndexRef.current = initialIndex;
      setActiveIndex(initialIndex);
      flatListRef.current?.scrollToOffset({
        offset: initialIndex * snapInterval,
        animated: false,
      });
      setIsInitialPositioned(true);
    });

    return () => cancelAnimationFrame(frame);
  }, [carouselWidth, initialIndex, snapInterval]);

  if (meals.length === 0) {
    return (
      <View
        className="items-center justify-center rounded-2xl px-8 py-8 gap-2"
        style={{ backgroundColor: theme.backgroundSecondary }}
      >
        <Ionicons
          name="restaurant-outline"
          size={32}
          color={theme.textSecondary}
        />
        <Text className="text-sm" style={{ color: theme.textSecondary }}>
          No menu available
        </Text>
      </View>
    );
  }

  const formatTime = (time: string) => {
    const [h, m] = time.split(":").map(Number);
    const period = h >= 12 ? "PM" : "AM";
    const hour = h % 12 || 12;
    return `${hour}:${m.toString().padStart(2, "0")} ${period}`;
  };

  const nextMealIndex = meals.findIndex((meal) => currentTime < meal.startTime);

  const renderCard = ({ item, index }: { item: Meal; index: number }) => {
    const isCurrentlyActive =
      currentTime >= item.startTime && currentTime < item.endTime;
    const isFinished = currentTime >= item.endTime;
    const isActive = index === activeIndex;
    const isExpanded = expandedMeal === item.type;

    const handlePress = () => {
      haptic("selection");
      setExpandedMeal(isExpanded ? null : item.type);
    };

    const isNextMeal = index === nextMealIndex && !isCurrentlyActive;

    const mealColor = MEAL_COLORS[item.type];
    const statusColor = isCurrentlyActive ? Colors.status.success
      : isNextMeal ? mealColor : theme.textSecondary;
    const statusText = isCurrentlyActive ? "Now" : isNextMeal ? "Next"
      : isFinished ? "Done" : "Later";

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isExpanded }}
        onPress={handlePress}
        className="py-2"
        style={{ width: cardWidth }}
      >
        <View
          style={[
            {
              backgroundColor: isDark ? Colors.black : theme.backgroundSecondary,
              borderColor: isCurrentlyActive ? Colors.status.success + "99" : theme.border,
            },
            !isActive && { opacity: 0.7, transform: [{ scale: 0.95 }] },
            isFinished && !isActive && { opacity: 0.5 },
          ]}
          className="min-h-[160px] overflow-hidden rounded-[22px] border p-5 gap-2"
        >
          {isDark && <CardGlow color={mealColor} muted={isFinished} />}
          {/* status row */}
          <View className="flex-row items-center gap-1">
            <View
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: statusColor }}
            />
            <Text className="text-[11px] font-semibold" style={{ color: isDark && isCurrentlyActive ? statusColor : theme.textSecondary }}>
              {statusText}
            </Text>
            <View className="flex-1" />
            <Ionicons
              name={isExpanded ? "chevron-up" : "chevron-down"}
              size={16}
              color={theme.textSecondary}
            />
          </View>

          {/* meal name */}
          <View className="flex-row items-center gap-2">
            <Ionicons
              name={MEAL_ICONS[item.type]}
              size={24}
              color={isDark ? Colors.gray[300] : theme.text}
            />
            <Text className="text-xl font-bold" style={{ color: isDark ? Colors.gray[200] : theme.text }}>
              {item.name}
            </Text>
          </View>

          {/* time */}
          <View className="flex-row items-center gap-1">
            <Ionicons
              name="time-outline"
              size={14}
              color={theme.textSecondary}
            />
            <Text className="text-[13px] font-medium" style={{ color: isDark ? Colors.gray[300] : theme.text }}>
              {formatTime(item.startTime)} - {formatTime(item.endTime)}
            </Text>
          </View>

          {/* items - preview or full */}
          {isExpanded ? (
            <MealItems items={item.items} past={isFinished} />
          ) : (
            <Text
              className="text-xs leading-[18px]"
              style={{ color: theme.textSecondary }}
              numberOfLines={2}
              ellipsizeMode="tail"
            >
              {item.items.join(", ")}
            </Text>
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <View
      className="-mx-4 w-full"
      onLayout={handleCarouselLayout}
      style={{ opacity: isInitialPositioned ? 1 : 0 }}
    >
      <FlatList
        ref={flatListRef}
        data={meals}
        renderItem={renderCard}
        keyExtractor={(item) => item.type}
        horizontal
        directionalLockEnabled
        nestedScrollEnabled
        scrollEventThrottle={16}
        showsHorizontalScrollIndicator={false}
        snapToInterval={snapInterval}
        decelerationRate="fast"
        initialNumToRender={meals.length}
        contentContainerStyle={{ paddingHorizontal: sideSpacing }}
        ItemSeparatorComponent={CardSeparator}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        getItemLayout={(_, index) => ({
          length: snapInterval,
          offset: snapInterval * index,
          index,
        })}
        {...touchHandlers}
        onScrollBeginDrag={() => {
          clearSnapTimer();
          beginDrag();
        }}
        onScrollEndDrag={touchHandlers.onTouchEnd}
        onMomentumScrollEnd={() => {
          finishDrag();
          if (!hasInitialScrolledRef.current) {
            hasInitialScrolledRef.current = true;
          } else {
            resetSnapTimer();
          }
        }}
      />

      {/* pagination dots */}
      <View className="mt-1 flex-row justify-center gap-1.5">
        {meals.map((_, index) => (
          <View
            key={index}
            className="h-1.5 w-1.5 rounded-full"
            style={{
              backgroundColor: index === activeIndex ? theme.text : theme.border,
            }}
          />
        ))}
      </View>
    </View>
  );
}
