// Widget backgrounds only accept solid colours, so gradients are drawn into a small
// PNG that the widget layers behind its content.

const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

const crc32 = (bytes: Uint8Array): number => {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};

const uint32 = (value: number): number[] => [
  (value >>> 24) & 0xff,
  (value >>> 16) & 0xff,
  (value >>> 8) & 0xff,
  value & 0xff,
];

const chunk = (type: string, data: Uint8Array): Uint8Array => {
  const typed = new Uint8Array([...type].map((letter) => letter.charCodeAt(0)));
  const body = new Uint8Array(typed.length + data.length);
  body.set(typed);
  body.set(data, typed.length);
  return new Uint8Array([...uint32(data.length), ...body, ...uint32(crc32(body))]);
};

// Uncompressed zlib stream: the image is tiny, so stored blocks keep this dependency-free.
const zlibStored = (raw: Uint8Array): Uint8Array => {
  const blocks: number[] = [0x78, 0x01];
  for (let offset = 0; offset < raw.length || offset === 0; offset += 65535) {
    const length = Math.min(65535, raw.length - offset);
    const last = offset + length >= raw.length ? 1 : 0;
    blocks.push(last, length & 0xff, length >>> 8, ~length & 0xff, (~length >>> 8) & 0xff);
    for (let index = 0; index < length; index += 1) blocks.push(raw[offset + index]);
    if (last) break;
  }
  let a = 1;
  let b = 0;
  for (const byte of raw) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return new Uint8Array([...blocks, ...uint32(((b << 16) | a) >>> 0)]);
};

export const parseHex = (hex: string): [number, number, number] => {
  const value = /^#[\da-f]{6}$/i.test(hex) ? hex : "#A78BFA";
  const channel = (index: number) => Number.parseInt(value.slice(index, index + 2), 16);
  return [channel(1), channel(3), channel(5)];
};

export type WidgetGradient = "glow" | "course" | "rise";

/**
 * Bunkialo's card gradient with a soft accent glow from the top-left corner:
 * The course variant follows the app's timetable gradient stops.
 * The rise variant glows from the bottom-right corner, behind a plate, over black or white.
 */
export const encodeWidgetGradient = (
  accent: string,
  dark = true,
  size = 96,
  style: WidgetGradient = "glow",
): Uint8Array => {
  const channels = parseHex(accent);
  const [from, to, strength] = dark ? [28, 5, 0.3] : [255, 239, 0.2];
  const courseBase = dark ? [4, 7, 13] : [255, 255, 255];
  const start = dark ? 0x70 / 255 : 0x45 / 255;
  const middle = dark ? 0x32 / 255 : 0x18 / 255;
  const raw = new Uint8Array(size * (size * 3 + 1));
  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x += 1) {
      const u = x / (size - 1);
      const v = y / (size - 1);
      const progress = (u + v) / 2;
      const pixel = row + 1 + x * 3;
      if (style === "course") {
        // Match the timetable card's accent stops: 70/32 in dark, 45/18 in light.
        const alpha = progress < 0.5
          ? start + (middle - start) * progress * 2
          : middle * (2 - progress * 2);
        for (let index = 0; index < 3; index += 1) {
          raw[pixel + index] = Math.round(courseBase[index] + (channels[index] - courseBase[index]) * alpha);
        }
      } else if (style === "rise") {
        const base = dark ? 0 : 255;
        const glow = (dark ? 0.62 : 0.42) * Math.max(0, 1 - Math.hypot(1 - u, (1 - v) * 1.1)) ** 1.4;
        for (let index = 0; index < 3; index += 1) {
          raw[pixel + index] = Math.round(base + (channels[index] - base) * glow);
        }
      } else {
        const base = from + (to - from) * progress;
        const glow = strength * Math.max(0, 1 - Math.hypot(u, v * 1.15) / 0.95) ** 2;
        for (let index = 0; index < 3; index += 1) {
          raw[pixel + index] = Math.round(base + (channels[index] - base) * glow);
        }
      }
    }
  }
  return encodeRgbPng(raw, size);
};

/** Wraps square RGB rows, each led by a zero filter byte, in a PNG file. */
export const encodeRgbPng = (raw: Uint8Array, size: number): Uint8Array => {
  const header = new Uint8Array([...uint32(size), ...uint32(size), 8, 2, 0, 0, 0]);
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", zlibStored(raw)),
    chunk("IEND", new Uint8Array()),
  ];
  const png = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    png.set(part, offset);
    offset += part.length;
  }
  return png;
};
