import { appFont } from "@/components/ui/text";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import type { MaterialTopTabBarProps } from "expo-router/js-top-tabs";
import { useState } from "react";
import { Animated, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

const BAR_HEIGHT = 64;
const INDICATOR_INSET = 6;

// Mica: a steady, nearly solid surface with a faint warm tint, not glass.
const MICA = {
  dark: {
    surface: ["#1D1C1A", "#131313"] as const,
    edge: "rgba(255,255,255,0.07)",
    indicator: "rgba(255,255,255,0.08)",
    active: "#FFC562",
  },
  light: {
    surface: ["#FBFAF7", "#F1F0EC"] as const,
    edge: "rgba(0,0,0,0.06)",
    indicator: "rgba(255,171,0,0.18)",
    active: "#9A5B00",
  },
};

export function MicaTabBar({ state, descriptors, emitter, position, jumpTo }: MaterialTopTabBarProps) {
  const isDark = useColorScheme() === "dark";
  const theme = isDark ? Colors.dark : Colors.light;
  const mica = isDark ? MICA.dark : MICA.light;
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const tabWidth = width / state.routes.length;
  const indexes = state.routes.map((_, index) => index);

  return (
    <View
      className="px-4 pt-1.5"
      style={{ backgroundColor: theme.background, paddingBottom: Math.max(insets.bottom, 12) }}
    >
      <View
        className="overflow-hidden rounded-[26px] border"
        style={{
          height: BAR_HEIGHT,
          backgroundColor: mica.surface[1],
          borderColor: mica.edge,
          shadowColor: Colors.black,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: isDark ? 0.4 : 0.08,
          shadowRadius: 16,
          elevation: 6,
        }}
      >
        <LinearGradient
          colors={mica.surface}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.4, y: 1 }}
          style={{ flex: 1, flexDirection: "row" }}
        >
          <View
            accessibilityRole="tablist"
            className="flex-1 flex-row"
            onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          >
            {width > 0 && indexes.length > 1 ? (
              <Animated.View
                pointerEvents="none"
                className="absolute rounded-[20px]"
                style={{
                  top: INDICATOR_INSET,
                  bottom: INDICATOR_INSET,
                  left: INDICATOR_INSET,
                  width: tabWidth - INDICATOR_INSET * 2,
                  backgroundColor: mica.indicator,
                  transform: [
                    {
                      translateX: position.interpolate({
                        inputRange: indexes,
                        outputRange: indexes.map((index) => index * tabWidth),
                      }),
                    },
                  ],
                }}
              />
            ) : null}

            {state.routes.map((route, index) => {
              const { options } = descriptors[route.key];
              const label = options.title ?? route.name;
              const focused = state.index === index;
              // 1 on this tab, fading to 0 as the pager moves to a neighbour.
              const activeness = position.interpolate({
                inputRange: [index - 1, index, index + 1],
                outputRange: [0, 1, 0],
                extrapolate: "clamp",
              });
              const restingness = activeness.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

              const onPress = () => {
                const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (focused || event.defaultPrevented) return;
                if (Platform.OS !== "web") void Haptics.selectionAsync();
                jumpTo(route.key);
              };

              return (
                <Pressable
                  key={route.key}
                  accessibilityRole="tab"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: focused }}
                  onPress={onPress}
                  onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
                  className="flex-1 items-center justify-center gap-0.5"
                >
                  <View className="h-6 w-6 items-center justify-center">
                    <Animated.View className="absolute" style={{ opacity: restingness }}>
                      {options.tabBarIcon?.({ focused: false, color: theme.tabIconDefault })}
                    </Animated.View>
                    <Animated.View className="absolute" style={{ opacity: activeness }}>
                      {options.tabBarIcon?.({ focused: true, color: mica.active })}
                    </Animated.View>
                  </View>
                  <View>
                    <Animated.Text
                      allowFontScaling={false}
                      numberOfLines={1}
                      className="text-[11px] font-medium"
                      style={{ ...appFont, color: theme.tabIconDefault, opacity: restingness }}
                    >
                      {label}
                    </Animated.Text>
                    <Animated.Text
                      allowFontScaling={false}
                      numberOfLines={1}
                      className="absolute inset-x-0 text-center text-[11px] font-semibold"
                      style={{ ...appFont, color: theme.text, opacity: activeness }}
                    >
                      {label}
                    </Animated.Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </LinearGradient>
      </View>
    </View>
  );
}
