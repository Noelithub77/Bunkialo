/**
 * Makes the frosted copy of every dish photo that the mess cards show: the dish on the right, melting into frosted glass on the left.
 * Run it after adding a photo or moving its plate: pnpm exec tsx scripts/frost-dish-photos.ts [output folder]
 */
import { mkdirSync } from "node:fs";
import Module from "node:module";
import { join, resolve } from "node:path";
import sharp from "sharp";

const WIDTH = 720;
const HEIGHT = 480;
/** Where the middle of the dish lands, and its radius, as parts of the frosted photo. */
const DISH = { x: 0.7, y: 0.54, radius: 0.5 };
/** Each blur covers the left side up to `from` and is gone by `to`, so the frost thins out towards the dish. */
const FROST = [{ sigma: 7, from: 0.46, to: 0.68 }, { sigma: 20, from: 0.36, to: 0.58 }, { sigma: 48, from: 0.2, to: 0.48 }];

// Metro turns a required image into a number. Here it becomes the file's path.
const extensions = (Module as unknown as { _extensions: Record<string, (module: { exports: unknown }, file: string) => void> })._extensions;
extensions[".webp"] = (module, file) => {
  module.exports = file;
};

/** A mask that is solid on the left and eases out to nothing. */
const mask = (from: number, to: number) => {
  const stops = Array.from({ length: 9 }, (_, step) => {
    const t = step / 8;
    return `<stop offset="${from + (to - from) * t}" stop-color="#fff" stop-opacity="${1 - t * t * (3 - 2 * t)}"/>`;
  }).join("");
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}"><defs><linearGradient id="g">${stops}</linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
};

async function frost(file: string, [x, y, radius]: [number, number, number], size: [number, number], output: string) {
  const scale = (DISH.radius * HEIGHT) / radius;
  const [width, height] = size.map((side) => Math.round(side * scale));
  const left = Math.round(DISH.x * WIDTH - x * scale);
  // Keep the photo over the whole height where it is tall enough.
  const top = Math.min(0, Math.max(HEIGHT - height, Math.round(DISH.y * HEIGHT - y * scale)));
  const pad = { left: Math.max(0, left), top: Math.max(0, top), right: Math.max(0, WIDTH - left - width), bottom: Math.max(0, HEIGHT - top - height) };
  const grown = await sharp(file).resize(width, height, { fit: "fill" }).extend({ ...pad, extendWith: "copy" }).png().toBuffer();
  const placed = await sharp(grown).extract({ left: Math.max(0, -left), top: Math.max(0, -top), width: WIDTH, height: HEIGHT }).png().toBuffer();
  const layers = await Promise.all(FROST.map(async ({ sigma, from, to }) => ({
    input: await sharp(await sharp(placed).blur(sigma).png().toBuffer()).ensureAlpha().composite([{ input: mask(from, to), blend: "dest-in" }]).png().toBuffer(),
  })));
  await sharp(placed).composite(layers).webp({ quality: 80, effort: 6 }).toFile(output);
}

async function main() {
  const { MEAL_PHOTOS, PHOTO_WIDTH, PHOTO_HEIGHT } = await import("../src/data/meal-photos");
  const folder = resolve(process.argv[2] ?? "src/assets/meals/frosted");
  mkdirSync(folder, { recursive: true });
  await Promise.all(Object.entries(MEAL_PHOTOS).map(([name, { image, plate }]) =>
    frost(String(image), plate, [PHOTO_WIDTH, PHOTO_HEIGHT], join(folder, `${name}.webp`))));
}

void main();
