import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "./storage";

interface FavouriteDishState {
  dishes: string[];
  toggle: (dish: string) => void;
}

export const useFavouriteDishStore = create<FavouriteDishState>()(
  persist(
    (set) => ({
      dishes: [],
      toggle: (dish) => set(({ dishes }) => ({
        dishes: dishes.includes(dish) ? dishes.filter((item) => item !== dish) : [...dishes, dish],
      })),
    }),
    { name: "favourite-dishes-v1", storage: createJSONStorage(() => zustandStorage) },
  ),
);
