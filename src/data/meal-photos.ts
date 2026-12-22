import type { DishPhoto } from "@/utils/dishes";

/** Raise this when a photo or its plate changes, so phones save it again for widgets and notifications. */
export const PHOTO_SET = 1;

/** Every photo is this size, so the plates below can use its pixels. */
export const PHOTO_WIDTH = 720;
export const PHOTO_HEIGHT = 450;

interface MealPhoto {
  image: number;
  /** The circle around the food: its centre and radius in the photo. */
  plate: [x: number, y: number, radius: number];
}

export const MEAL_PHOTOS: Record<DishPhoto, MealPhoto> = {
  biryani: { image: require("../assets/meals/biryani.webp"), plate: [332, 170, 165] },
  bun: { image: require("../assets/meals/bun.webp"), plate: [350, 215, 205] },
  chaat: { image: require("../assets/meals/chaat.webp"), plate: [330, 215, 205] },
  "chicken-curry": { image: require("../assets/meals/chicken-curry.webp"), plate: [360, 190, 156] },
  "chicken-roast": { image: require("../assets/meals/chicken-roast.webp"), plate: [340, 212, 200] },
  curry: { image: require("../assets/meals/curry.webp"), plate: [370, 190, 185] },
  dal: { image: require("../assets/meals/dal.webp"), plate: [366, 212, 205] },
  dosa: { image: require("../assets/meals/dosa.webp"), plate: [372, 230, 210] },
  "fried-rice": { image: require("../assets/meals/fried-rice.webp"), plate: [374, 190, 185] },
  idli: { image: require("../assets/meals/idli.webp"), plate: [330, 215, 210] },
  naan: { image: require("../assets/meals/naan.webp"), plate: [355, 225, 215] },
  "pav-bhaji": { image: require("../assets/meals/pav-bhaji.webp"), plate: [350, 235, 200] },
  pazhampuri: { image: require("../assets/meals/pazhampuri.webp"), plate: [380, 225, 215] },
  samosa: { image: require("../assets/meals/samosa.webp"), plate: [410, 225, 215] },
  sweetcorn: { image: require("../assets/meals/sweetcorn.webp"), plate: [356, 222, 180] },
  "vada-pav": { image: require("../assets/meals/vada-pav.webp"), plate: [320, 225, 205] },
};
