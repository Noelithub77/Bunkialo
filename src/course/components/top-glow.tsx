import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useId } from "react";
import { View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

/** A warm light behind the top of the page that fades out before every edge. */
export function TopGlow({ top, height }: { top: number; height: number }) {
  const isDark = useColorScheme() === "dark";
  const id = `glow-${useId().replace(/:/g, "")}`;
  return (
    <View pointerEvents="none" className="absolute left-0 right-0" style={{ top, height }}>
      {/* Android keeps the gradient at its first size, so a new height needs a new drawing. */}
      <Svg key={height} width="100%" height="100%">
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={Colors.accent} stopOpacity={isDark ? 0.24 : 0.3} />
            <Stop offset="0.55" stopColor={Colors.accent} stopOpacity={isDark ? 0.08 : 0.1} />
            <Stop offset="1" stopColor={Colors.accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
