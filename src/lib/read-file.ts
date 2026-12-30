import { dayOf } from "./dates";
import { readTable, type ImportRow } from "./import-columns";

// Runs in the browser, so the server never has to open files from outside.
// The libraries are loaded only when a file is chosen.
export async function readImportFile(file: File): Promise<ImportRow[]> {
  if (file.size > 5 * 1024 * 1024) throw new Error("This file is larger than 5 MB.");
  let table: string[][];
  if (/\.csv$/i.test(file.name)) {
    const { default: Papa } = await import("papaparse");
    table = Papa.parse<string[]>(await file.text(), { skipEmptyLines: true }).data;
  } else if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import("read-excel-file/browser");
    table = (await readSheet(file)).map((row) => row.map(cellText));
  } else if (/\.pdf$/i.test(file.name)) {
    const { readPdf } = await import("./read-pdf");
    table = await readPdf(file);
  } else {
    throw new Error("Choose an Excel (.xlsx), CSV or PDF file. Save an old .xls file as .xlsx first.");
  }
  const rows = readTable(table);
  if (typeof rows === "string") throw new Error(rows);
  if (!rows.length) throw new Error("This file has no rows below the column names.");
  return rows;
}

function cellText(cell: unknown): string {
  if (cell == null) return "";
  if (cell instanceof Date) return dayOf(cell);
  // 92.80000000000001 is how Excel sometimes keeps 92.80
  if (typeof cell === "number") return String(Math.round(cell * 100) / 100);
  return String(cell);
}
