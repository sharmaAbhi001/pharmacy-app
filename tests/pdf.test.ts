import { readFile } from "node:fs/promises";
import path from "node:path";
import * as pdf from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { readTable, type ImportRow } from "@/lib/import-columns";
import { readPdfTable } from "@/lib/read-pdf";

const file = (name: string) => readFile(path.join(import.meta.dirname, "files", name));
const read = async (name: string) => readPdfTable(pdf, new Uint8Array(await file(name)));

describe("stock PDF", () => {
  // Both have 120 rows on several pages, with long names. One has a grid, the other is lined up with spaces.
  it.each(["middle.pdf", "mono.pdf"])("reads every cell of %s", async (name) => {
    const rows = readTable(await read(name)) as ImportRow[];
    const cells = rows.map((r) => [r.medicine, r.salt, r.pack, r.batch, r.expiry, r.quantity, r.mrp, r.price]);
    expect(cells).toEqual(JSON.parse(String(await file("stock-rows.json"))));
  });
  it("says so when the PDF is a scan", async () => {
    await expect(read("scan.pdf")).rejects.toThrow("photo or a scan");
  });
});
