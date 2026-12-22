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
  /** The colour the dish casts on a card. */
  glow: string;
}

export const MEAL_PHOTOS: Record<DishPhoto, MealPhoto> = {
  biryani: { image: require("../assets/meals/biryani.webp"), plate: [332, 170, 165], glow: "#B07A22" },
  bun: { image: require("../assets/meals/bun.webp"), plate: [350, 215, 205], glow: "#8E3F1C" },
  chaat: { image: require("../assets/meals/chaat.webp"), plate: [330, 215, 205], glow: "#B5621F" },
  "chicken-curry": { image: require("../assets/meals/chicken-curry.webp"), plate: [360, 190, 156], glow: "#C2471B" },
  "chicken-roast": { image: require("../assets/meals/chicken-roast.webp"), plate: [340, 212, 200], glow: "#B83A1C" },
  curry: { image: require("../assets/meals/curry.webp"), plate: [370, 190, 185], glow: "#D2691E" },
  dal: { image: require("../assets/meals/dal.webp"), plate: [366, 212, 205], glow: "#B8961F" },
  dosa: { image: require("../assets/meals/dosa.webp"), plate: [372, 230, 210], glow: "#B9792F" },
  "fried-rice": { image: require("../assets/meals/fried-rice.webp"), plate: [374, 190, 185], glow: "#A88A2E" },
  idli: { image: require("../assets/meals/idli.webp"), plate: [330, 215, 210], glow: "#A86F3A" },
  naan: { image: require("../assets/meals/naan.webp"), plate: [355, 225, 215], glow: "#B07F46" },
  "pav-bhaji": { image: require("../assets/meals/pav-bhaji.webp"), plate: [350, 235, 200], glow: "#C23B1E" },
  pazhampuri: { image: require("../assets/meals/pazhampuri.webp"), plate: [380, 225, 215], glow: "#AE8A22" },
  samosa: { image: require("../assets/meals/samosa.webp"), plate: [410, 225, 215], glow: "#B87726" },
  sweetcorn: { image: require("../assets/meals/sweetcorn.webp"), plate: [356, 222, 180], glow: "#B8860B" },
  "vada-pav": { image: require("../assets/meals/vada-pav.webp"), plate: [320, 225, 205], glow: "#B58432" },
};
