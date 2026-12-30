// One row of a stock file or a supplier's bill, exactly as typed.
export const IMPORT_FIELDS = [
  "medicine", "salt", "maker", "category", "unit", "pack", "batch", "expiry", "quantity", "free",
  "mrp", "price", "discount", "gst", "prescription", "rack", "barcode",
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
export type ImportRow = Record<ImportField, string>;

// Column names that people commonly use, without spaces and signs.
const NAMES: Record<ImportField, string[]> = {
  medicine: ["medicine", "medicinename", "brand", "brandname", "product", "productname", "item", "itemname", "name", "description"],
  salt: ["salt", "saltname", "generic", "genericname", "composition", "content"],
  maker: ["manufacturer", "company", "maker", "mfg", "mfr", "mfgby"],
  category: ["type", "category"],
  unit: ["unit", "form"],
  pack: ["unitsperpack", "packsize", "tabletsperpack", "tabletsperstrip", "pack", "packing"],
  batch: ["batch", "batchno", "batchnumber", "bno"],
  expiry: ["expiry", "expirydate", "exp", "expdate", "expmonth"],
  quantity: ["quantity", "qty", "stock", "closingstock", "quantityinunits", "packs"],
  free: ["free", "freeqty", "freepacks", "scheme", "sch"],
  mrp: ["mrp", "mrprs"],
  price: ["purchaseprice", "rate", "ptr", "purchaserate", "prate", "cost", "purchasepricers"],
  discount: ["discount", "disc", "discountpercent"],
  gst: ["gst", "gstrate", "gstpercent", "tax"],
  prescription: ["prescription", "needsprescription", "rx", "scheduleh"],
  rack: ["rack", "shelf", "location"],
  barcode: ["barcode", "ean", "code"],
};

const clean = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

export const fieldOf = (heading: string) => IMPORT_FIELDS.find((field) => NAMES[field].includes(clean(heading))) ?? null;

export function readTable(table: string[][]): ImportRow[] | string {
  // Some files have a title above the column names, so look for the first row that has both.
  const at = table.slice(0, 15).findIndex((row) => {
    const names = row.map(clean);
    return names.some((n) => NAMES.medicine.includes(n)) && names.some((n) => NAMES.batch.includes(n));
  });
  if (at < 0) return "The Medicine and Batch columns were not found. Use the sample file as a guide.";
  const heads = table[at].map(clean);
  const position = {} as Record<ImportField, number>;
  for (const field of IMPORT_FIELDS) position[field] = heads.findIndex((h) => NAMES[field].includes(h));
  return table
    .slice(at + 1)
    .filter((row) => row.some((cell) => cell.trim()))
    .map((row) => {
      const result = {} as ImportRow;
      for (const field of IMPORT_FIELDS) result[field] = (row[position[field]] ?? "").trim().slice(0, 200);
      return result;
    });
}
