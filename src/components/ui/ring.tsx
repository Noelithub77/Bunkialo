import Svg, { Circle } from "react-native-svg";
import type { ReactNode } from "react";
import { View } from "react-native";

/** A ring filled clockwise from the top, with its value in the middle. */
export function Ring({ share, color, track, size, width, children }: {
  share: number;
  color: string;
  track: string;
  size: number;
  width: number;
  children: ReactNode;
}) {
  const radius = (size - width) / 2;
  const length = 2 * Math.PI * radius;
  const filled = Math.min(1, Math.max(0, share)) * length;
  return (
    <View className="items-center justify-center" style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={track} strokeWidth={width} fill="none" />
        {filled > 0 ? (
          <Circle
            cx={size / 2} cy={size / 2} r={radius} stroke={color} strokeWidth={width} fill="none" strokeLinecap="round"
            strokeDasharray={[filled, length]} transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}
