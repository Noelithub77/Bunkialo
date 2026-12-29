import { getLoadedFonts } from "expo-font";
import type { ComponentProps } from "react";
import { Text as NativeText } from "react-native";

/**
 * Android takes Nunito from the build (`app.config.ts`) and browsers from `web-styles.css`. Naming a font the
 * build does not have turns medium and semibold into regular, so older builds keep the phone's own font.
 */
export const appFont = process.env.EXPO_OS === "android" && getLoadedFonts().includes("Nunito")
  ? { fontFamily: "Nunito" }
  : undefined;

/** Every word in the app. React Native has no default font, so each text sets it here. */
export function Text({ style, ...props }: ComponentProps<typeof NativeText>) {
  return <NativeText {...props} style={appFont ? [appFont, style] : style} />;
}
