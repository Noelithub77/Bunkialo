const PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
/** Extensions Cloudflare turns into Markdown at no cost, by the type the LMS sends. */
const CONVERTED: Readonly<Record<string, string>> = {
  "application/pdf": "pdf",
  "application/vnd.ms-excel": "xls",
  "application/vnd.oasis.opendocument.spreadsheet": "ods",
  "application/vnd.oasis.opendocument.text": "odt",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};
const IMAGES: Readonly<Record<string, string>> = { gif: "image/gif", jpeg: "image/jpeg", jpg: "image/jpeg", png: "image/png", webp: "image/webp" };
const MAX_SLIDE_BYTES = 4 * 1024 * 1024;

export const isDocument = (type: string): boolean => type === PPTX || type in CONVERTED;

/** What a file is. Moodle sends some downloads without a real type, so its name decides then. */
export const fileType = (sent: string, name: string): string => {
  const type = sent.split(";")[0].trim().toLowerCase();
  if (isDocument(type) || /^(image|text)\/|json$/.test(type)) return type;
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  if (extension === "pptx") return PPTX;
  return Object.keys(CONVERTED).find((known) => CONVERTED[known] === extension) ?? IMAGES[extension] ?? type;
};

const inflate = async (bytes: Uint8Array): Promise<string> => {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of reader) {
    size += chunk.byteLength;
    // A tiny file can unpack to gigabytes.
    if (size > MAX_SLIDE_BYTES) throw new Error("A slide is too large to read.");
    chunks.push(chunk);
  }
  return new Blob(chunks).text();
};

/** The words on each slide. Cloudflare's converter does not know PowerPoint, which is a zip of XML pages. */
export async function slidesText(file: ArrayBuffer): Promise<string> {
  const view = new DataView(file);
  let end = file.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error("This is not a PowerPoint file.");
  const slides: { number: number; at: number; packed: boolean; size: number }[] = [];
  let at = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0; left -= 1) {
    const nameLength = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(new Uint8Array(file, at + 46, nameLength));
    const number = name.match(/^ppt\/slides\/slide(\d+)\.xml$/)?.[1];
    if (number) {
      const header = view.getUint32(at + 42, true);
      slides.push({
        at: header + 30 + view.getUint16(header + 26, true) + view.getUint16(header + 28, true),
        number: Number(number),
        packed: view.getUint16(at + 10, true) === 8,
        size: view.getUint32(at + 20, true),
      });
    }
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  const pages: string[] = [];
  for (const slide of slides.sort((a, b) => a.number - b.number)) {
    const bytes = new Uint8Array(file, slide.at, slide.size);
    const xml = slide.packed ? await inflate(bytes) : new TextDecoder().decode(bytes);
    const lines = xml.split("</a:p>").map((paragraph) =>
      [...paragraph.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(([, text]) => text).join("")).filter((line) => line.trim());
    const text = lines.join("\n").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
    pages.push(`## Slide ${slide.number}\n${text}`);
  }
  return pages.join("\n\n");
}

/** The text inside a document, or null when it cannot be read, such as a scan. */
export async function documentText(ai: Ai | undefined, bytes: ArrayBuffer, type: string): Promise<string | null> {
  try {
    if (type === PPTX) return await slidesText(bytes);
    if (!ai) return null;
    const name = `file.${CONVERTED[type]}`;
    const [result] = await ai.toMarkdown([{ blob: new File([bytes], name, { type }), name }], { conversionOptions: { pdf: { metadata: false } } });
    if (!result || !("data" in result) || !result.data) return null;
    // A scan comes back with only its page headings.
    return result.data.replace(/^#.*$/gm, "").trim() ? result.data : null;
  } catch (error) {
    console.error(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error", message: "Document text failed", type }));
    return null;
  }
}
