import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { View } from "react-native";

/** A soft glow that rises from the bottom edge of a card. */
function CardRise({ color, dark }: { color: string; dark: boolean }) {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[color + "00", color + (dark ? "2E" : "24"), color + (dark ? "A6" : "80")]}
      locations={[0, 0.55, 1]}
      start={{ x: 0.5, y: 0.35 }}
      end={{ x: 0.5, y: 1 }}
      style={{ position: "absolute", inset: 0 }}
    />
  );
}

/** A card lit from below. Its outline fades into the glow, so no grey line crosses the colour. */
export function RiseCard({ color, outline, className = "", children }: {
  /** The glow, or nothing for a plain card. */
  color: string | null;
  outline?: string;
  className?: string;
  children: ReactNode;
}) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const line = outline ?? theme.border;
  return (
    <View className="grow overflow-hidden rounded-[22px] p-px" style={{ backgroundColor: theme.background }}>
      {color ? <CardRise color={color} dark={dark} /> : null}
      <LinearGradient
        pointerEvents="none"
        colors={[line, color ? line + "00" : line]}
        start={{ x: 0.5, y: 0.3 }}
        end={{ x: 0.5, y: 0.8 }}
        style={{ position: "absolute", inset: 0 }}
      />
      <View className={`grow overflow-hidden rounded-[21px] ${className}`} style={{ backgroundColor: theme.background }}>
        {color ? <CardRise color={color} dark={dark} /> : null}
        {children}
      </View>
    </View>
  );
}
