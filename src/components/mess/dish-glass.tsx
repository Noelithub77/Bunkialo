import { Colors } from "@/constants/theme";
import { FROSTED_PHOTOS } from "@/data/frosted-photos";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { DishPhoto } from "@/utils/dishes";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { View } from "react-native";

/** A dish filling its card: clear on the right, frosted glass behind the words on the left. */
export function DishGlass({ photo }: { photo: DishPhoto }) {
  const dark = useColorScheme() === "dark";
  const { background } = dark ? Colors.dark : Colors.light;
  return (
    <View pointerEvents="none" style={{ position: "absolute", inset: 0 }}>
      <Image
        source={FROSTED_PHOTOS[photo]}
        accessible={false}
        contentFit="cover"
        contentPosition="right"
        style={{ position: "absolute", inset: 0 }}
      />
      <LinearGradient
        colors={dark ? [`${background}F2`, `${background}CC`, `${background}2E`] : [`${background}E6`, `${background}B8`, `${background}00`]}
        locations={dark ? [0, 0.46, 0.96] : [0, 0.42, 0.82]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={{ position: "absolute", inset: 0 }}
      />
      <LinearGradient
        colors={[`${background}${dark ? "B8" : "A8"}`, `${background}00`]}
        locations={[0, 0.5]}
        style={{ position: "absolute", inset: 0 }}
      />
    </View>
  );
}
