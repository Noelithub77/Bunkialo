import { pageScale } from "@/utils/page-scale";
import { useWindowDimensions } from "react-native";

/**
 * Laptops zoom the page (`web-styles.css`), but the window size and measured positions stay in screen pixels.
 * Phones shrink it through the viewport (`page-scale.ts`), where only the window size stays in screen pixels.
 */
export function useLayoutSize() {
  const { width, height } = useWindowDimensions();
  const scale = Number(getComputedStyle(document.body).zoom) || 1;
  return { width: width / scale / pageScale, height: height / scale / pageScale, scale };
}
