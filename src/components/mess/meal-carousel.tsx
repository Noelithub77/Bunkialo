import { Colors } from "@/constants/theme";
import {
  getNearbyMeals,
  type Meal,
  type MealType,
} from "@/data/mess";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useCarouselGesture } from "@/hooks/use-carousel-gesture";
import Ionicons from "@expo/vector-icons/Ionicons";
import { haptic } from "@/utils/haptics";
import { nowMinute } from "@/utils/clock";
import { MealCarouselCard } from "./meal-carousel-card";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  type LayoutChangeEvent,
  View,
} from "react-native";
import { Text } from "@/components/ui/text";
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
  const { meals, initialIndex, tomorrow } = getNearbyMeals(now);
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

  const renderCard = ({ item, index }: { item: Meal; index: number }) => (
    <View className="py-2" style={{ width: cardWidth }}>
      <MealCarouselCard
        meal={item}
        minute={tomorrow ? -1 : nowMinute(now)}
        focused={index === activeIndex}
        expanded={expandedMeal === item.type}
        onPress={() => {
          haptic("selection");
          setExpandedMeal(expandedMeal === item.type ? null : item.type);
        }}
      />
    </View>
  );

  return (
    <View
      className="-mx-4"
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
        // Android detaches cards that are off screen, and a dish photo may not come back with them.
        removeClippedSubviews={false}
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
