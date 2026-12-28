import { useFonts } from "expo-font";
import { fontFiles } from "./font-files";

/** True once Nunito is ready, or has failed to load. */
export function useRewindFonts() {
  const [loaded, error] = useFonts(fontFiles);
  return loaded || error !== null;
}
