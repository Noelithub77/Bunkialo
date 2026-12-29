import { Skia } from "@shopify/react-native-skia";
import { File, Paths } from "expo-file-system";
import type { AssignmentUploadLocalFile } from "@/types";
import type { ScanFilterId } from "./filters";
import { disposePage, filteredJpeg, readPage } from "./page-image";
import { buildPdf, type PdfPage } from "./pdf";

/** Sharp first. A smaller one is made only when the assignment's size limit asks for it. */
const SIZES = [{ side: 2200, quality: 82 }, { side: 1600, quality: 72 }, { side: 1200, quality: 60 }];

const fileName = (title: string) => `${title.replace(/[\\/:*?"<>|_]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Scan"}.pdf`;

/** Lets the screen draw between two heavy pages. */
const breathe = () => new Promise<void>((resolve) => { setTimeout(resolve, 0); });

export async function saveScan({ uris, filter, title, maxBytes }: {
  uris: string[]; filter: ScanFilterId; title: string; maxBytes: number | null;
}): Promise<AssignmentUploadLocalFile> {
  for (const { side, quality } of SIZES) {
    const pages: PdfPage[] = [];
    for (const uri of uris) {
      await breathe();
      const image = readPage(Skia, await Skia.Data.fromURI(uri), side);
      try {
        pages.push(filteredJpeg(Skia, image, filter, quality));
      } finally {
        disposePage(image);
      }
    }
    const pdf = buildPdf(pages);
    if (maxBytes !== null && maxBytes > 0 && pdf.length > maxBytes) continue;
    const name = fileName(title);
    // Its own name on disk, so a second scan never replaces one that waits to be submitted.
    const file = new File(Paths.cache, `scan-${Date.now()}.pdf`);
    file.create({ overwrite: true });
    file.write(pdf);
    return { uri: file.uri, name, mimeType: "application/pdf", size: pdf.length };
  }
  throw new Error("These pages are too large for this assignment. Scan fewer pages.");
}

export function deletePages(uris: string[]) {
  for (const uri of uris) {
    try {
      new File(uri).delete();
    } catch {
      // Android clears this folder by itself.
    }
  }
}
