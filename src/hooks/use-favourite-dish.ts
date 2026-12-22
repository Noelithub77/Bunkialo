import { Toast } from "@/components/shared/ui/molecules/toast";
import { FAVOURITES_AVAILABLE, toggleFavouriteDish } from "@/services/favourite-dishes";
import { useFavouriteDishStore } from "@/stores/favourite-dish-store";
import { dishName, isPlainItem } from "@/utils/dishes";
import { haptic } from "@/utils/haptics";

/** The favourites and a way to change one. Nothing to toggle for rice and milk, or away from Android. */
export function useFavouriteDishes() {
  const dishes = useFavouriteDishStore((state) => state.dishes);
  return {
    isFavourite: (item: string) => dishes.includes(dishName(item)),
    canFavourite: (item: string) => FAVOURITES_AVAILABLE && !isPlainItem(item),
    toggle: (item: string) => {
      const dish = dishName(item);
      const adding = !dishes.includes(dish);
      haptic("selection");
      void toggleFavouriteDish(dish)
        .then((allowed) => {
          if (!adding) return;
          Toast.show(allowed ? `You'll hear before ${dish} is served` : "Turn on notifications to hear about it", {
            type: allowed ? "success" : "error",
          });
        })
        .catch(() => Toast.show("Could not set the reminder", { type: "error" }));
    },
  };
}
