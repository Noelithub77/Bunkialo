import { matchFont, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode, type SkCanvas, type SkColor, type SkFont, type SkShader, type SkTypeface } from "@shopify/react-native-skia";
import type { Ink, Pen, Point, TextLook } from "./pen";

const colors = new Map<string, SkColor>();
const glows = new Map<string, SkShader>();
const fonts = new Map<string, SkFont>();

function kept<T>(cache: Map<string, T>, key: string, make: () => T): T {
  const known = cache.get(key);
  if (known !== undefined) return known;
  const fresh = make();
  cache.set(key, fresh);
  return fresh;
}

let typefaces: { bold: SkTypeface; regular: SkTypeface } | null = null;
export function setTypefaces(faces: { bold: SkTypeface; regular: SkTypeface }) {
  typefaces = faces;
  fonts.clear();
}

const colorOf = (color: string) => kept(colors, color, () => Skia.Color(color));
const fontOf = ({ size, bold }: TextLook) =>
  kept(fonts, `${size}${bold}`, () => typefaces ? Skia.Font(bold ? typefaces.bold : typefaces.regular, size) : matchFont({ fontFamily: "sans-serif", fontSize: size, fontWeight: bold ? "bold" : "normal" }));
/** A light one unit wide, stretched to size when drawn, so frames share it. */
const glowOf = (color: string) => kept(glows, color, () => (
  Skia.Shader.MakeRadialGradient({ x: 0, y: 0 }, 1, [colorOf(color), colorOf(`${color}00`)], null, TileMode.Clamp)
));

const paint = Skia.Paint();
paint.setAntiAlias(true);
const stroke = Skia.Paint();
stroke.setAntiAlias(true);
stroke.setStyle(PaintStyle.Stroke);
stroke.setStrokeCap(StrokeCap.Round);
stroke.setStrokeJoin(StrokeJoin.Round);

function pathOf(points: readonly Point[], close: boolean) {
  const path = Skia.PathBuilder.Make();
  points.forEach(([x, y], index) => (index ? path.lineTo(x, y) : path.moveTo(x, y)));
  if (close) path.close();
  return path.build();
}

/** Draws with Skia, the same shapes as `canvasPen`. */
export function skiaPen(canvas: SkCanvas): Pen {
  const fill = (ink: Ink, top: number, bottom: number, alpha: number) => {
    const plain = typeof ink === "string";
    paint.setShader(plain ? null : Skia.Shader.MakeLinearGradient(
      { x: 0, y: top }, { x: 0, y: bottom }, [colorOf(ink[0]), colorOf(ink[1])], null, TileMode.Clamp,
    ));
    paint.setColor(colorOf(plain ? ink : ink[0]));
    paint.setAlphaf(pen.opacity * alpha);
    return paint;
  };
  const pen: Pen = {
    opacity: 1,
    circle: (x, y, radius, ink, alpha = 1) => { canvas.drawCircle(x, y, Math.max(0, radius), fill(ink, y - radius, y + radius, alpha)); },
    glow: (x, y, radius, color, alpha) => {
      paint.setShader(glowOf(color));
      paint.setAlphaf(Math.max(0, pen.opacity * alpha));
      canvas.save();
      canvas.translate(x, y);
      canvas.scale(radius, radius);
      canvas.drawCircle(0, 0, 1, paint);
      canvas.restore();
    },
    box: (x, y, width, height, corner, ink, alpha = 1) => {
      canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, width, height), corner, corner), fill(ink, y, y + height, alpha));
    },
    line: (points, width, color, alpha = 1) => {
      stroke.setColor(colorOf(color));
      stroke.setAlphaf(pen.opacity * alpha);
      stroke.setStrokeWidth(width);
      canvas.drawPath(pathOf(points, false), stroke);
    },
    shape: (points, ink, alpha = 1) => {
      const heights = points.map(([, y]) => y);
      canvas.drawPath(pathOf(points, true), fill(ink, Math.min(...heights), Math.max(...heights), alpha));
    },
    text: (text, x, y, look, alpha = 1, room = Infinity) => {
      const font = fontOf(look);
      const widthOf = (part: string) => font.getGlyphWidths(font.getGlyphIDs(part)).reduce((sum, width) => sum + width, 0);
      let shown = text;
      while (widthOf(shown) > room) shown = `${shown.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
      const shift = look.align === "center" ? widthOf(shown) / 2 : look.align === "right" ? widthOf(shown) : 0;
      canvas.drawText(shown, x - shift, y, fill(look.ink, 0, 0, alpha), font);
    },
  };
  return pen;
}
