import { useWindowDimensions } from "react-native";

/** The window in layout units. `scale` is how much larger the page is drawn: always 1 on Android. */
export function useLayoutSize() {
  const { width, height } = useWindowDimensions();
  return { width, height, scale: 1 };
}
