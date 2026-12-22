import { LinearGradient } from "expo-linear-gradient";

/** A soft glow that rises from the bottom edge of a card. */
export function CardRise({ color, dark }: { color: string; dark: boolean }) {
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
