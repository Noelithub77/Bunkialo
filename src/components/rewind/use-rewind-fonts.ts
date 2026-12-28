import { useTypeface } from "@shopify/react-native-skia";
import { useFonts } from "expo-font";
import { useLayoutEffect, useState } from "react";
import { fontFiles, NOTE_FONT, TITLE_FONT } from "./font-files";
import { setTypefaces } from "./scenes/skia-pen";

/** True once the words and the pictures can both use Nunito, or have to do without it. */
export function useRewindFonts() {
  const [loaded, error] = useFonts(fontFiles);
  const [failed, setFailed] = useState(false);
  // Skia cannot see the fonts the app loads, so it reads the same files itself.
  const bold = useTypeface(fontFiles[TITLE_FONT], () => setFailed(true));
  const regular = useTypeface(fontFiles[NOTE_FONT], () => setFailed(true));
  // Before the first picture is drawn, which happens in a later effect.
  useLayoutEffect(() => {
    if (bold && regular) setTypefaces({ bold, regular });
  }, [bold, regular]);
  return (loaded || error !== null) && (failed || (bold !== null && regular !== null));
}
