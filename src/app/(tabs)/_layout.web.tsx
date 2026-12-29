import { LANDING_PATH } from "@/constants/links";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useGestureUiStore } from "@/stores/gesture-ui-store";
import { scheduleIdleTask } from "@/utils/scheduling";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Link, usePathname } from "expo-router";
import MaterialTopTabs from "expo-router/js-top-tabs";
import { startTransition, useEffect, useRef, useState, type ComponentProps } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

type IconName = ComponentProps<typeof Ionicons>["name"];
type TabItem = {
  href: "/faculty" | "/timetable" | "/" | "/mess" | "/attendance";
  icon: IconName;
  label: string;
  path: string;
};

const TABS: TabItem[] = [
  {
    href: "/faculty",
    icon: "people-outline",
    label: "Faculty",
    path: "/faculty",
  },
  {
    href: "/timetable",
    icon: "time-outline",
    label: "Timetable",
    path: "/timetable",
  },
  { href: "/", icon: "grid-outline", label: "Dashboard", path: "/" },
  {
    href: "/mess",
    icon: "restaurant-outline",
    label: "Mess",
    path: "/mess",
  },
  {
    href: "/attendance",
    icon: "calendar-outline",
    label: "Bunks",
    path: "/attendance",
  },
];

const RAIL_GLOW = "radial-gradient(circle at 50% 0%, rgba(255, 197, 98, 0.16), transparent 75%)";

const SLIDE = {
  transitionDuration: "320ms",
  transitionProperty: "transform",
  transitionTimingFunction: "cubic-bezier(0.2, 0.8, 0.2, 1)",
} as const;

export const unstable_settings = { anchor: "index" };

const NavigationItem = ({
  item,
  compact,
}: {
  compact: boolean;
  item: TabItem;
}) => {
  const pathname = usePathname();
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const selected = pathname === item.path;

  return (
    <Link href={item.href} asChild prefetch>
      <Pressable
        accessibilityRole="link"
        accessibilityState={{ selected }}
        className={
          compact
            ? "min-w-[64px] flex-1 items-center gap-1 rounded-xl px-2 py-2"
            : "w-full items-center gap-1.5 rounded-2xl px-1 py-3"
        }
        style={{
          backgroundColor: selected && (compact || !isDark) ? theme.backgroundSecondary : "transparent",
          ...(selected && !compact && isDark ? { backgroundImage: RAIL_GLOW } : null),
        }}
      >
        <Ionicons
          name={item.icon}
          size={compact ? 21 : 26}
          color={selected ? (compact ? theme.text : theme.amberInk) : theme.textSecondary}
        />
        <Text
          className={
            compact ? "text-[11px] font-medium" : "text-[13px] font-bold"
          }
          style={{ color: selected ? theme.text : theme.textSecondary }}
        >
          {item.label}
        </Text>
      </Pressable>
    </Link>
  );
};

/** Slides the tabs with a browser transition, except while a finger holds them or the window changes size. */
const useTabSlide = () => {
  const reducedMotion = useReducedMotion();
  const [held, setHeld] = useState(false);
  const [measured, setMeasured] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return {
    listeners: {
      swipeStart: () => setHeld(true),
      swipeEnd: () => setHeld(false),
    },
    onLayout: () => {
      setMeasured(false);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setMeasured(true), 150);
    },
    style: measured && !held && !reducedMotion ? SLIDE : undefined,
  };
};

const WebTabNavigator = ({
  backgroundColor,
  isHorizontalContentGestureActive,
}: {
  backgroundColor: string;
  isHorizontalContentGestureActive: boolean;
}) => {
  const slide = useTabSlide();
  const [lazyEnabled, setLazyEnabled] = useState(true);
  const [lazyPreloadDistance, setLazyPreloadDistance] = useState(1);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelIdle: (() => void) | null = null;

    const raf = requestAnimationFrame(() => {
      cancelIdle = scheduleIdleTask(
        () => {
          if (cancelled) return;
          startTransition(() => {
            setLazyPreloadDistance(2);
          });
          timer = setTimeout(() => {
            if (cancelled) return;
            startTransition(() => {
              setLazyPreloadDistance(4);
              setLazyEnabled(false);
            });
          }, 300);
        },
        { timeoutMs: 600, fallbackDelayMs: 250 },
      );
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      cancelIdle?.();
      if (timer) clearTimeout(timer);
    };
  }, []);

  return (
    <View className="min-w-0 flex-1" onLayout={slide.onLayout}>
      <MaterialTopTabs
        pagerStyle={slide.style}
        screenListeners={slide.listeners}
        backBehavior="initialRoute"
        tabBar={() => null}
        screenOptions={{
          sceneStyle: { backgroundColor },
          // The pager would slide from JavaScript, which stutters while a tab loads.
          animationEnabled: false,
          swipeEnabled: !isHorizontalContentGestureActive,
          lazy: lazyEnabled,
          lazyPreloadDistance,
        }}
      >
        <MaterialTopTabs.Screen
          name="faculty"
          options={{ title: "Faculty" }}
        />
        <MaterialTopTabs.Screen
          name="timetable"
          options={{ title: "Timetable" }}
        />
        <MaterialTopTabs.Screen
          name="index"
          options={{ title: "Dashboard" }}
        />
        <MaterialTopTabs.Screen name="mess" options={{ title: "Mess" }} />
        <MaterialTopTabs.Screen
          name="attendance"
          options={{ title: "Bunks" }}
        />
      </MaterialTopTabs>
    </View>
  );
};

export default function WebTabLayout() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const isHorizontalContentGestureActive = useGestureUiStore(
    (state) => state.isHorizontalContentGestureActive,
  );

  const content = (
    <WebTabNavigator
      backgroundColor={theme.background}
      isHorizontalContentGestureActive={isHorizontalContentGestureActive}
    />
  );

  if (!isDesktop) {
    return (
      <View className="flex-1" style={{ backgroundColor: theme.background }}>
        {content}
        <View
          className="flex-row gap-1 border-t px-2 pb-2 pt-1"
          style={{ backgroundColor: theme.background, borderColor: theme.border }}
        >
          {TABS.map((item) => (
            <NavigationItem compact item={item} key={item.path} />
          ))}
        </View>
      </View>
    );
  }

  return (
    <View
      className="flex-1 flex-row"
      style={{ backgroundColor: theme.background }}
    >
      <View
        className="w-[104px] items-center border-r px-2.5 py-6"
        style={{ backgroundColor: theme.background, borderColor: theme.border }}
      >
        <a href={LANDING_PATH} aria-label="Bunkialo home" className="mb-6 rounded-full">
          <img src="/logo.svg" alt="" width={48} height={48} className="block" />
        </a>
        <View className="w-full gap-2">
          {TABS.map((item) => (
            <NavigationItem compact={false} item={item} key={item.path} />
          ))}
        </View>
      </View>
      {content}
    </View>
  );
}
