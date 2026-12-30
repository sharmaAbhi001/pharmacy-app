import { fieldOf, type ImportField } from "./import-columns";

// A PDF has no columns. It only has pieces of text and where each one is drawn,
// so the table is rebuilt from the positions of the column names.
export type PdfText = { text: string; x: number; width: number; y: number; height: number };
type Cell = { text: string; left: number; right: number; parts: PdfText[] };
type Line = { y: number; height: number; cells: Cell[] };
type Row = { y: number; height: number; cells: string[] };

const DATA: ImportField[] = ["batch", "expiry", "quantity", "mrp"];

function toCell(parts: PdfText[]): Cell {
  const last = parts[parts.length - 1];
  return { text: parts.map((p) => p.text).join(" "), left: parts[0].x, right: last.x + last.width, parts };
}

const letterOf = (part: PdfText) => part.width / part.text.length;

function toWords(part: PdfText): PdfText[] {
  const letter = letterOf(part);
  return [...part.text.matchAll(/\S+/g)].map((match) => ({
    ...part,
    text: match[0],
    x: part.x + match.index * letter,
    width: match[0].length * letter,
  }));
}

function toLines(page: PdfText[]): Line[] {
  const groups: PdfText[][] = [];
  for (const part of page.flatMap(toWords).sort((a, b) => a.y - b.y)) {
    const group = groups.at(-1);
    if (group && part.y - group[0].y <= group[0].height * 0.4) group.push(part);
    else groups.push([part]);
  }
  return groups.map((group) => {
    group.sort((a, b) => a.x - b.x);
    const cells: PdfText[][] = [];
    for (const part of group) {
      const before = cells.at(-1)?.at(-1);
      // A space between two words is narrower than the space between two columns.
      if (before && part.x - (before.x + before.width) < 1.3 * Math.max(letterOf(before), letterOf(part))) cells.at(-1)!.push(part);
      else cells.push([part]);
    }
    return { y: group[0].y, height: group[0].height, cells: cells.map(toCell) };
  });
}

// Splits column names that are printed close together, such as "Batch No. Exp."
function splitHeading(cell: Cell): Cell[] {
  if (fieldOf(cell.text)) return [cell];
  const found: Cell[] = [];
  for (let at = 0; at < cell.parts.length; ) {
    let end = cell.parts.length;
    while (end > at && !fieldOf(toCell(cell.parts.slice(at, end)).text)) end--;
    if (end === at) return [cell];
    found.push(toCell(cell.parts.slice(at, end)));
    at = end;
  }
  return new Set(found.map((c) => fieldOf(c.text))).size === found.length ? found : [cell];
}

const overlap = (a: Cell, b: Cell) => Math.min(a.right, b.right) - Math.max(a.left, b.left);

// The column a piece of text sits under. With none above it, the nearest one.
function columnOf(cell: Cell, heads: Cell[]) {
  let best = 0;
  for (let i = 1; i < heads.length; i++) if (overlap(cell, heads[i]) > overlap(cell, heads[best])) best = i;
  return best;
}

function spread(line: Line, heads: Cell[]): Row {
  const cells = heads.map(() => "");
  const put = (cell: Cell) => {
    const at = columnOf(cell, heads);
    cells[at] = `${cells[at]} ${cell.text}`.trim();
  };
  for (const cell of line.cells) {
    // Two columns printed close together look like one piece. It is cut where a word starts under a column name.
    let from = 0;
    cell.parts.forEach((part, at) => {
      if (at > from && heads.some((h) => Math.abs(h.left - part.x) < letterOf(part))) {
        put(toCell(cell.parts.slice(from, at)));
        from = at;
      }
    });
    put(toCell(cell.parts.slice(from)));
  }
  return { y: line.y, height: line.height, cells };
}

export function tableFromPdf(pages: PdfText[][]): string[][] | string {
  if (!pages.some((page) => page.some((p) => p.text.trim()))) {
    return "This PDF is a photo or a scan, so its text cannot be read. Ask for the Excel or CSV file, or save a PDF from the billing software.";
  }
  const table: string[][] = [];
  let heads: Cell[] | null = null;
  let fields: (ImportField | null)[] = [];

  for (const page of pages) {
    let rows: Row[] = [];
    let pieces: Row[] = [];
    let headLine: Line | null = null;

    // A long name can continue on the line above or below, so a loose piece goes to the closest row.
    const finish = () => {
      const nameAt = fields.indexOf("medicine");
      const saltAt = fields.indexOf("salt");
      for (const row of rows) {
        const mine = pieces.filter((piece) => {
          const away = Math.abs(piece.y - row.y);
          const others = [...rows.filter((r) => r !== row).map((r) => r.y), ...(headLine ? [headLine.y] : [])];
          return away < piece.height * 2.5 && others.every((y) => Math.abs(piece.y - y) > away);
        });
        for (const at of [nameAt, saltAt]) {
          if (at < 0) continue;
          row.cells[at] = [...mine, row].sort((a, b) => a.y - b.y).map((r) => r.cells[at]).filter(Boolean).join(" ");
        }
        if (nameAt >= 0 && !/^(grand |sub |page )?total\b/i.test(row.cells[nameAt])) table.push(row.cells);
      }
      rows = [];
      pieces = [];
    };

    for (const line of toLines(page)) {
      const titles = line.cells.flatMap(splitHeading);
      const names = titles.map((c) => fieldOf(c.text));
      if (names.includes("medicine") && names.includes("batch")) {
        finish();
        if (heads && names.join() !== fields.join()) return "The columns change between the pages of this PDF. Use the Excel or CSV file.";
        if (!heads) table.push(titles.map((c) => c.text));
        heads = titles;
        fields = names;
        headLine = line;
        continue;
      }
      if (!heads) continue;
      const row = spread(line, heads);
      const filled = fields.filter((field, i) => field && row.cells[i]) as ImportField[];
      if (filled.filter((field) => DATA.includes(field)).length >= 2) rows.push(row);
      else if (filled.length && filled.every((field) => field === "medicine" || field === "salt")) pieces.push(row);
    }
    finish();
  }
  return heads ? table : "The Medicine and Batch columns were not found in this PDF. Use the Excel or CSV file.";
}
