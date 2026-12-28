import { Canvas, createPicture, Picture } from "@shopify/react-native-skia";
import { useCallback } from "react";
import { useSharedValue } from "react-native-reanimated";
import { drawFrame, fitScene } from "./scenes/player";
import { skiaPen } from "./scenes/skia-pen";
import type { StageProps } from "./stage-props";
import { useStoryClock } from "./use-story-clock";

/** The moving picture behind a page. */
export function Stage({ scene, before, width, height, top, words }: StageProps) {
  const picture = useSharedValue(createPicture(() => undefined));
  const draw = useCallback((time: number) => {
    const { scale, x, y } = fitScene(width, height - top, words);
    picture.set(createPicture((canvas) => {
      canvas.translate(x, y + top);
      canvas.scale(scale, scale);
      drawFrame(skiaPen(canvas), scene, before, time, width / scale, height / scale);
    }, { width, height }));
  }, [picture, scene, before, width, height, top, words]);
  useStoryClock(draw);
  return <Canvas style={{ width, height }}><Picture picture={picture} /></Canvas>;
}
