// The billing screen and the server both use this file, so the customer
// always pays the amount that was on the screen.

export type BillLine = {
  mrp: number; // paise for one pack
  unitsPerPack: number;
  qty: number; // in single units, such as tablets
  gstRate: number; // percent, already included in the MRP
};

export const lineAmount = (mrp: number, unitsPerPack: number, qty: number) =>
  Math.round((mrp * qty) / unitsPerPack);

export const roundToRupee = (paise: number) => Math.round(paise / 100) * 100;

export function calculateBill(lines: BillLine[], discountPercent: number) {
  const items = lines.map((line) => {
    const gross = lineAmount(line.mrp, line.unitsPerPack, line.qty);
    const net = gross - Math.round((gross * discountPercent) / 100);
    const taxable = Math.round((net * 100) / (100 + line.gstRate));
    return { gross, net, taxable, gst: net - taxable };
  });
  const sum = (key: "gross" | "net" | "taxable" | "gst") => items.reduce((total, item) => total + item[key], 0);
  const net = sum("net");
  const total = roundToRupee(net);
  return {
    items,
    gross: sum("gross"),
    discount: sum("gross") - net,
    net,
    taxable: sum("taxable"),
    gst: sum("gst"),
    roundOff: total - net,
    total,
  };
}

// Splits GST into two halves that always add up again.
export const halves = (gst: number) => ({ cgst: Math.floor(gst / 2), sgst: Math.ceil(gst / 2) });

// The share of an amount for the units between two counts. Returning a bill
// in parts gives exactly the same sum as returning it all at once.
export const shareOf = (amount: number, qty: number, from: number, to: number) =>
  Math.round((amount * to) / qty) - Math.round((amount * from) / qty);

export type PurchaseLine = { packs: number; rate: number; discountPercent: number; gstRate: number };

export function calculatePurchase(lines: PurchaseLine[]) {
  const items = lines.map((line) => {
    const amount = Math.round((line.packs * line.rate * (100 - line.discountPercent)) / 100);
    return { amount, gst: Math.round((amount * line.gstRate) / 100) };
  });
  const taxable = items.reduce((t, i) => t + i.amount, 0);
  const gst = items.reduce((t, i) => t + i.gst, 0);
  const total = roundToRupee(taxable + gst);
  return { items, taxable, gst, roundOff: total - taxable - gst, total };
}
