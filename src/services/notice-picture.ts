import LiveUpdates from "@/utils/live-updates/native";
import { File, Paths } from "expo-file-system";
import { Image } from "react-native";

/** One file for each notice, which the website serves by its address. */
const PICTURES: Record<string, number> = {
  "allpyq-launch-2026-04": require("../../public/notices/allpyq-launch-2026-04.webp"),
  "assistants-2026-12": require("../../public/notices/assistants-2026-12.webp"),
  "campus-map-2026-12": require("../../public/notices/campus-map-2026-12.webp"),
  "live-updates-switch-2026-12": require("../../public/notices/live-updates-switch-2026-12.webp"),
  "star-on-github-2026-11": require("../../public/notices/star-on-github-2026-11.webp"),
};

/** Android's notifications cannot read bundled images, so the picture is saved to a file once. */
export async function noticePicture(id: string): Promise<string | undefined> {
  if (!LiveUpdates || !Object.hasOwn(PICTURES, id)) return undefined;
  try {
    const file = new File(Paths.cache, `notice-${id}.jpg`);
    if (file.exists) return file.uri;
    const source = Image.resolveAssetSource(PICTURES[id])?.uri;
    if (!source) return undefined;
    return (await LiveUpdates.savePhoto(source, file.uri, null)) ? file.uri : undefined;
  } catch (error) {
    // The text matters more than its picture.
    console.warn("Notice picture could not be saved", error);
    return undefined;
  }
}
