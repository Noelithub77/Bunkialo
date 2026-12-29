import type { ComponentProps } from "react";
import { Text as NativeText } from "react-native";

/** Android takes Nunito from the build (`app.config.ts`) and browsers from `web-styles.css`. Builds without it use the phone's font. */
export const appFont = process.env.EXPO_OS === "android" ? { fontFamily: "Nunito" } : undefined;

/** Every word in the app. React Native has no default font, so each text sets it here. */
export function Text({ style, ...props }: ComponentProps<typeof NativeText>) {
  return <NativeText {...props} style={appFont ? [appFont, style] : style} />;
}
