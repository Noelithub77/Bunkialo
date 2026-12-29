import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { fadeStops } from "@/utils/fade-stops";
import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { View } from "react-native";

/** A soft glow that rises from the bottom edge of a card. */
function CardRise({ color, dark }: { color: string; dark: boolean }) {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={dark ? fadeStops(color, (part) => 0.62 * part ** 2.2) : [color + "00", color + "24", color + "80"]}
      locations={dark ? undefined : [0, 0.55, 1]}
      start={{ x: 0.5, y: dark ? 0.18 : 0.35 }}
      end={{ x: 0.5, y: 1 }}
      style={{ position: "absolute", inset: 0 }}
    />
  );
}

/**
 * A card lit from below. In dark mode its light or photo fades into black and is its only edge, so just a plain card has an outline.
 * In light mode the outline fades into the glow.
 */
export function RiseCard({ color, photo, outline, className = "", children }: {
  /** The glow, or nothing for a plain card. */
  color: string | null;
  /** A picture behind the words, which fades out by itself. */
  photo?: ReactNode;
  /** The outline in light mode. */
  outline?: string;
  className?: string;
  children: ReactNode;
}) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const line = dark ? theme.border : outline ?? theme.border;
  const edge = !dark || (!color && !photo);
  return (
    <View className="grow overflow-hidden rounded-[22px] p-px" style={{ backgroundColor: theme.background }}>
      {color ? <CardRise color={color} dark={dark} /> : null}
      {edge ? (
        <LinearGradient
          pointerEvents="none"
          colors={[line, color ? line + "00" : line]}
          start={{ x: 0.5, y: 0.3 }}
          end={{ x: 0.5, y: 0.8 }}
          style={{ position: "absolute", inset: 0 }}
        />
      ) : null}
      <View className={`grow overflow-hidden rounded-[21px] ${className}`} style={{ backgroundColor: theme.background }}>
        {color ? <CardRise color={color} dark={dark} /> : null}
        {photo}
        {children}
      </View>
    </View>
  );
}
