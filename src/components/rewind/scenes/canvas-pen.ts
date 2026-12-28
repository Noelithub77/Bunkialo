import { NOTE_FONT, TITLE_FONT } from "../font-files";
import type { Ink, Pen, Point } from "./pen";

const FALLBACK = "system-ui, -apple-system, Roboto, sans-serif";

/** Draws with the browser's canvas. */
export function canvasPen(context: CanvasRenderingContext2D): Pen {
  const fill = (ink: Ink, top: number, bottom: number) => {
    if (typeof ink === "string") return ink;
    const fade = context.createLinearGradient(0, top, 0, bottom);
    fade.addColorStop(0, ink[0]);
    fade.addColorStop(1, ink[1]);
    return fade;
  };
  const trace = (points: readonly Point[]) => {
    context.beginPath();
    points.forEach(([x, y], index) => (index ? context.lineTo(x, y) : context.moveTo(x, y)));
  };
  const pen: Pen = {
    opacity: 1,
    circle: (x, y, radius, ink, alpha = 1) => {
      context.globalAlpha = pen.opacity * alpha;
      context.fillStyle = fill(ink, y - radius, y + radius);
      context.beginPath();
      context.arc(x, y, Math.max(0, radius), 0, Math.PI * 2);
      context.fill();
    },
    glow: (x, y, radius, color, alpha) => {
      context.globalAlpha = Math.max(0, pen.opacity * alpha);
      const light = context.createRadialGradient(x, y, 0, x, y, radius);
      light.addColorStop(0, color);
      light.addColorStop(1, `${color}00`);
      context.fillStyle = light;
      context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    },
    box: (x, y, width, height, corner, ink, alpha = 1) => {
      context.globalAlpha = pen.opacity * alpha;
      context.fillStyle = fill(ink, y, y + height);
      context.beginPath();
      context.roundRect(x, y, width, height, corner);
      context.fill();
    },
    line: (points, width, color, alpha = 1) => {
      context.globalAlpha = pen.opacity * alpha;
      context.strokeStyle = color;
      context.lineWidth = width;
      context.lineCap = "round";
      context.lineJoin = "round";
      trace(points);
      context.stroke();
    },
    shape: (points, ink, alpha = 1) => {
      const heights = points.map(([, y]) => y);
      context.globalAlpha = pen.opacity * alpha;
      context.fillStyle = fill(ink, Math.min(...heights), Math.max(...heights));
      trace(points);
      context.closePath();
      context.fill();
    },
    text: (text, x, y, { size, ink, bold, align = "left" }, alpha = 1, room = Infinity) => {
      context.globalAlpha = pen.opacity * alpha;
      context.fillStyle = ink;
      context.font = `${size}px ${bold ? TITLE_FONT : NOTE_FONT}, ${FALLBACK}`;
      context.textAlign = align;
      let shown = text;
      while (context.measureText(shown).width > room) shown = `${shown.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
      context.fillText(shown, x, y);
    },
  };
  return pen;
}
