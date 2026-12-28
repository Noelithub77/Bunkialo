import { useCallback, useRef } from "react";
import { canvasPen } from "./scenes/canvas-pen";
import { drawFrame, fitScene } from "./scenes/player";
import type { StageProps } from "./stage-props";
import { useStoryClock } from "./use-story-clock";

export function Stage({ scene, before, width, height, top, words }: StageProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const draw = useCallback((time: number) => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const sharp = window.devicePixelRatio || 1;
    const [wide, tall] = [Math.round(width * sharp), Math.round(height * sharp)];
    // Setting the size also clears the canvas, so only do it when it changed.
    if (context.canvas.width !== wide || context.canvas.height !== tall) Object.assign(context.canvas, { width: wide, height: tall });
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalAlpha = 1;
    context.clearRect(0, 0, wide, tall);
    const { scale, x, y } = fitScene(width, height - top, words);
    context.setTransform(sharp * scale, 0, 0, sharp * scale, sharp * x, sharp * (y + top));
    drawFrame(canvasPen(context), scene, before, time, width / scale, height / scale);
  }, [scene, before, width, height, top, words]);
  useStoryClock(draw);
  return <canvas ref={canvas} aria-hidden style={{ width, height, display: "block" }} />;
}
