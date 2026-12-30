import { tableFromPdf, type PdfText } from "./pdf-table";

const MAX_PAGES = 200;
type PdfLibrary = typeof import("pdfjs-dist/legacy/build/pdf.mjs");

// The PDF is opened in the browser, so it never leaves the shop's device.
export async function readPdf(file: File): Promise<string[][]> {
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdf.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  return readPdfTable(pdf, new Uint8Array(await file.arrayBuffer()));
}

export async function readPdfTable(pdf: PdfLibrary, data: Uint8Array): Promise<string[][]> {
  const task = pdf.getDocument({ data });
  try {
    const document = await task.promise.catch((error: { name?: string }) => {
      throw new Error(error?.name === "PasswordException" ? "This PDF has a password. Save a copy without it first." : "This PDF could not be opened.");
    });
    if (document.numPages > MAX_PAGES) throw new Error(`This PDF has more than ${MAX_PAGES} pages. Split it first.`);
    const pages: PdfText[][] = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const view = page.getViewport({ scale: 1 });
      const { items } = await page.getTextContent();
      pages.push(
        items.flatMap((item) => {
          if (!("str" in item)) return [];
          const [, , , , x, y] = pdf.Util.transform(view.transform, item.transform);
          return [{ text: item.str, x, y, width: item.width, height: item.height || 8 }];
        }),
      );
    }
    const table = tableFromPdf(pages);
    if (typeof table === "string") throw new Error(table);
    return table;
  } finally {
    await task.destroy();
  }
}
