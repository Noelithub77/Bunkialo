import { Colors } from "@/constants/theme";
import { FROSTED_PHOTOS } from "@/data/frosted-photos";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { DishPhoto } from "@/utils/dishes";
import { fadeStops } from "@/utils/fade-stops";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { View } from "react-native";

/** Solid at the edge, gone at the dish, and level at both ends so the photo has no visible border. */
const coverAt = (part: number) => 1 - part * part * (3 - 2 * part);

/** A dish filling its card: clear at the bottom right, frosted behind the words. In dark mode it melts into black at the top and left. */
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
        colors={dark ? fadeStops(background, coverAt) : [`${background}E6`, `${background}B8`, `${background}00`]}
        locations={dark ? undefined : [0, 0.42, 0.82]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: dark ? 0.84 : 1, y: 0.5 }}
        style={{ position: "absolute", inset: 0 }}
      />
      <LinearGradient
        colors={dark ? fadeStops(background, coverAt) : [`${background}A8`, `${background}00`]}
        locations={dark ? undefined : [0, 0.5]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: dark ? 0.76 : 1 }}
        style={{ position: "absolute", inset: 0 }}
      />
    </View>
  );
}
