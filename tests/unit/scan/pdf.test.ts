import { expect, test } from "vitest";
import { buildPdf } from "@/scan/pdf";

// PDF readers jump to these byte positions, so one wrong count makes the file unreadable.
test("every table entry points at its object, also after picture bytes that are not text", () => {
  const jpeg = Uint8Array.of(0xff, 0xd8, 0xe2, 0x82, 0xac, 0x0a, 0xff, 0xd9);
  const text = Buffer.from(buildPdf([{ jpeg, width: 1000, height: 1414 }, { jpeg, width: 1414, height: 1000 }])).toString("latin1");
  const table = Number(/startxref\n(\d+)/.exec(text)?.[1]);
  expect(text.slice(table, table + 8)).toBe("xref\n0 9");
  const offsets = [...text.slice(table).matchAll(/(\d{10}) 00000 n /g)].map(([, offset]) => Number(offset));
  expect(offsets.map((offset) => text.slice(offset, offset + 7))).toEqual(offsets.map((_, index) => `${index + 1} 0 obj`));
});
