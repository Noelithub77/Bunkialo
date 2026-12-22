import type { ComponentRef, RefObject } from "react";
import { findNodeHandle, Platform, Share, type View } from "react-native";

/** Shares what a view shows as a picture. Browsers cannot capture one, so they share the text. */
export async function sharePicture(view: RefObject<ComponentRef<typeof View> | null>, name: string, text: string): Promise<void> {
  if (Platform.OS === "web") {
    await Share.share({ message: text });
    return;
  }
  // Skia is large, so it loads only when someone shares.
  const [{ makeImageFromView }, { File, Paths }, { shareAsync }] = await Promise.all([
    import("@shopify/react-native-skia"), import("expo-file-system"), import("expo-sharing"),
  ]);
  const picture = await makeImageFromView({ current: findNodeHandle(view.current) ?? null });
  if (!picture) throw new Error("The picture could not be captured.");
  const file = new File(Paths.cache, `${name}.png`);
  file.write(picture.encodeToBytes());
  await shareAsync(file.uri, { mimeType: "image/png", dialogTitle: text });
}
