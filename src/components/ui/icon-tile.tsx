import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { View } from "react-native";

/** An icon on a soft tile of its own colour, which is a six digit hex. */
export function IconTile({ icon, color }: { icon: ComponentProps<typeof Ionicons>["name"]; color: string }) {
  return (
    <View className="h-9 w-9 items-center justify-center rounded-md" style={{ backgroundColor: `${color}29` }}>
      <Ionicons name={icon} size={17} color={color} />
    </View>
  );
}
