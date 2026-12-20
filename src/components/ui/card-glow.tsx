import { LinearGradient } from "expo-linear-gradient";

export function CardGlow({ color, muted = false }: { color: string; muted?: boolean }) {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[color + (muted ? "24" : "42"), color + (muted ? "0A" : "12"), color + "00"]}
      locations={[0, 0.42, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0.72, y: 0.48 }}
      style={{ position: "absolute", inset: 0 }}
    />
  );
}
