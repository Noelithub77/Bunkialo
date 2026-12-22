import { MEAL_PHOTOS, PHOTO_HEIGHT, PHOTO_WIDTH } from "@/data/meal-photos";
import type { DishPhoto } from "@/utils/dishes";
import { Image } from "expo-image";
import { View, type ViewStyle } from "react-native";

/** A dish as a round plate, cut from its photo. */
export function DishPlate({ photo, size, style }: { photo: DishPhoto; size: number; style?: ViewStyle }) {
  const { image, plate: [x, y, radius] } = MEAL_PHOTOS[photo];
  const scale = size / (2 * radius);
  return (
    <View
      pointerEvents="none"
      className="overflow-hidden rounded-full"
      style={[{ width: size, height: size }, style]}
    >
      <Image
        source={image}
        accessible={false}
        contentFit="fill"
        style={{
          position: "absolute", width: PHOTO_WIDTH * scale, height: PHOTO_HEIGHT * scale,
          left: size / 2 - x * scale, top: size / 2 - y * scale,
        }}
      />
    </View>
  );
}
