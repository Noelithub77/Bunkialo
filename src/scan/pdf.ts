export interface PdfPage {
  jpeg: Uint8Array;
  width: number;
  height: number;
}

const PAGE_WIDTH = 595;

const ascii = (text: string) => Uint8Array.from(text, (letter) => letter.charCodeAt(0));

/** A PDF that holds each JPEG as it is, one to a page. */
export function buildPdf(pages: PdfPage[]): Uint8Array {
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const write = (chunk: Uint8Array) => { chunks.push(chunk); length += chunk.length; };
  const object = (id: number, ...body: (string | Uint8Array)[]) => {
    offsets[id] = length;
    write(ascii(`${id} 0 obj\n`));
    for (const part of body) write(typeof part === "string" ? ascii(part) : part);
    write(ascii("\nendobj\n"));
  };

  write(ascii("%PDF-1.4\n"));
  // Bytes above 127 tell mail and file apps that this is not plain text.
  write(Uint8Array.of(0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a));
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, index) => `${3 + index * 3} 0 R`).join(" ")}] >>`);
  pages.forEach(({ jpeg, width, height }, index) => {
    const id = 3 + index * 3;
    const tall = Math.round((PAGE_WIDTH * height) / width);
    const drawing = `q ${PAGE_WIDTH} 0 0 ${tall} 0 0 cm /Scan Do Q`;
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${tall}] /Resources << /XObject << /Scan ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`);
    object(id + 1, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, "\nendstream");
    object(id + 2, `<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`);
  });

  const table = length;
  const entries = offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`);
  write(ascii(`xref\n0 ${entries.length + 1}\n0000000000 65535 f \n${entries.join("")}trailer\n<< /Size ${entries.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`));

  const pdf = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) { pdf.set(chunk, at); at += chunk.length; }
  return pdf;
}
