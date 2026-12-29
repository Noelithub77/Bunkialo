import type { Skia as SkiaValue, SkCanvas, SkData, SkImage } from "@shopify/react-native-skia";
import { FILTER_SHADER, type ScanFilterId } from "./filters";

// Skia comes in as a value, so a script can run the same code outside the app.
type SkiaApi = typeof SkiaValue;

export interface PageImage {
  page: SkImage;
  /** The bare sheet: small, with its writing filled in. */
  paper: SkImage;
}

const PAPER_SIDE = 320;
const INK_REACH = 4;
const PAPER_BLUR = 7;
// Skia's own numbers. Importing its enums would load Skia here.
const CLAMP = 0;
const LINEAR = 1;
const MIPMAP_LINEAR = 2;
const JPEG = 3;

const fit = (width: number, height: number, side: number) => {
  const scale = Math.min(1, side / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
};

function draw(Skia: SkiaApi, size: { width: number; height: number }, paint: (canvas: SkCanvas) => void): SkImage {
  const surface = Skia.Surface.MakeOffscreen(size.width, size.height);
  if (!surface) throw new Error("Could not draw the page");
  paint(surface.getCanvas());
  surface.flush();
  const snapshot = surface.makeImageSnapshot();
  // The screen draws on another thread, which cannot use this surface's texture.
  const image = snapshot.makeNonTextureImage() ?? snapshot;
  if (image !== snapshot) snapshot.dispose();
  surface.dispose();
  return image;
}

function resize(Skia: SkiaApi, image: SkImage, side: number, filtered = false): SkImage {
  const size = fit(image.width(), image.height(), side);
  return draw(Skia, size, (canvas) => {
    const paint = Skia.Paint();
    if (filtered) {
      const filled = Skia.ImageFilter.MakeDilate(INK_REACH, INK_REACH);
      paint.setImageFilter(Skia.ImageFilter.MakeBlur(PAPER_BLUR, PAPER_BLUR, CLAMP, filled));
    }
    canvas.drawImageRectOptions(
      image, Skia.XYWHRect(0, 0, image.width(), image.height()), Skia.XYWHRect(0, 0, size.width, size.height),
      LINEAR, MIPMAP_LINEAR, paint,
    );
  });
}

export function readPage(Skia: SkiaApi, data: SkData, side: number): PageImage {
  const full = Skia.Image.MakeImageFromEncoded(data);
  if (!full) throw new Error("Could not read the scanned page");
  const page = resize(Skia, full, side);
  full.dispose();
  return { page, paper: resize(Skia, page, PAPER_SIDE, true) };
}

export function disposePage({ page, paper }: PageImage) {
  page.dispose();
  paper.dispose();
}

/** The page as the student sees it on screen, ready for the PDF. */
export function filteredJpeg(Skia: SkiaApi, { page, paper }: PageImage, filter: ScanFilterId, quality: number) {
  const effect = Skia.RuntimeEffect.Make(FILTER_SHADER);
  if (!effect) throw new Error("Could not prepare the filter");
  const size = { width: page.width(), height: page.height() };
  const stretch = Skia.Matrix();
  stretch.scale(size.width / paper.width(), size.height / paper.height());
  const image = draw(Skia, size, (canvas) => {
    const paint = Skia.Paint();
    paint.setShader(effect.makeShaderWithChildren([filter, filter, 1], [
      page.makeShaderOptions(CLAMP, CLAMP, LINEAR, 0),
      paper.makeShaderOptions(CLAMP, CLAMP, LINEAR, 0, stretch),
    ]));
    canvas.drawPaint(paint);
  });
  const jpeg = image.encodeToBytes(JPEG, quality);
  image.dispose();
  return { ...size, jpeg };
}
