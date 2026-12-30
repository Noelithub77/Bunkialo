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
  "aloo-roast": { image: require("../assets/meals/aloo-roast.webp"), plate: [360, 225, 195] },
  biryani: { image: require("../assets/meals/biryani.webp"), plate: [332, 170, 165] },
  bonda: { image: require("../assets/meals/bonda.webp"), plate: [362, 225, 215] },
  bun: { image: require("../assets/meals/bun.webp"), plate: [350, 215, 205] },
  "butter-chicken": { image: require("../assets/meals/butter-chicken.webp"), plate: [360, 225, 200] },
  chaat: { image: require("../assets/meals/chaat.webp"), plate: [330, 215, 205] },
  "chicken-curry": { image: require("../assets/meals/chicken-curry.webp"), plate: [360, 190, 156] },
  "chicken-roast": { image: require("../assets/meals/chicken-roast.webp"), plate: [340, 212, 200] },
  "chilli-chicken": { image: require("../assets/meals/chilli-chicken.webp"), plate: [360, 225, 205] },
  chole: { image: require("../assets/meals/chole.webp"), plate: [235, 225, 200] },
  curry: { image: require("../assets/meals/curry.webp"), plate: [370, 190, 185] },
  dal: { image: require("../assets/meals/dal.webp"), plate: [366, 212, 205] },
  dosa: { image: require("../assets/meals/dosa.webp"), plate: [372, 230, 210] },
  "fried-rice": { image: require("../assets/meals/fried-rice.webp"), plate: [374, 190, 185] },
  idli: { image: require("../assets/meals/idli.webp"), plate: [330, 215, 210] },
  kanji: { image: require("../assets/meals/kanji.webp"), plate: [371, 225, 195] },
  kurma: { image: require("../assets/meals/kurma.webp"), plate: [314, 225, 215] },
  naan: { image: require("../assets/meals/naan.webp"), plate: [355, 225, 215] },
  "pav-bhaji": { image: require("../assets/meals/pav-bhaji.webp"), plate: [350, 235, 200] },
  pazhampuri: { image: require("../assets/meals/pazhampuri.webp"), plate: [380, 225, 215] },
  poha: { image: require("../assets/meals/poha.webp"), plate: [349, 225, 215] },
  puri: { image: require("../assets/meals/puri.webp"), plate: [370, 225, 215] },
  sadya: { image: require("../assets/meals/sadya.webp"), plate: [480, 225, 215] },
  samosa: { image: require("../assets/meals/samosa.webp"), plate: [410, 225, 215] },
  sweetcorn: { image: require("../assets/meals/sweetcorn.webp"), plate: [356, 222, 180] },
  "vada-pav": { image: require("../assets/meals/vada-pav.webp"), plate: [320, 225, 205] },
};
