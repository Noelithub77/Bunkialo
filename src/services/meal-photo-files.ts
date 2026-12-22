import { MEAL_PHOTOS, PHOTO_SET } from "@/data/meal-photos";
import type { DishPhoto } from "@/utils/dishes";
import LiveUpdates from "@/utils/live-updates/native";
import { Directory, File, Paths } from "expo-file-system";
import { Image } from "react-native";

export const isDishPhoto = (name: string): name is DishPhoto => Object.hasOwn(MEAL_PHOTOS, name);

const saving = new Map<string, Promise<string | undefined>>();

async function save(photo: DishPhoto, shape: "whole" | "plate", directory: Directory): Promise<string | undefined> {
  if (!LiveUpdates) return undefined;
  try {
    if (!directory.exists) directory.create({ intermediates: true });
    const file = new File(directory, `meal-${PHOTO_SET}-${shape}-${photo}.${shape === "plate" ? "png" : "jpg"}`);
    if (file.exists) return file.uri;
    const { image, plate } = MEAL_PHOTOS[photo];
    const source = Image.resolveAssetSource(image)?.uri;
    if (!source) return undefined;
    return (await LiveUpdates.savePhoto(source, file.uri, shape === "plate" ? plate : null)) ? file.uri : undefined;
  } catch (error) {
    console.warn("Meal photo could not be saved", error);
    return undefined;
  }
}

/** A dish photo as a file that widgets and notifications can read while the app is closed. */
export function mealPhotoFile(photo: DishPhoto, shape: "whole" | "plate", directory = new Directory(Paths.document, "meals")) {
  const key = `${directory.uri}:${shape}:${photo}`;
  const file = saving.get(key) ?? save(photo, shape, directory);
  saving.set(key, file);
  return file;
}
