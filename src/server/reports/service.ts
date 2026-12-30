import type { Types } from "mongoose";
import { halves } from "@/lib/bill-math";
import { dayOf, formatExpiry, monthRange } from "@/lib/dates";
import { PAY_METHODS } from "@/lib/options";
import { oid, onlyOwner, type Actor } from "@/server/actor";
import { Purchase } from "@/server/db/models/purchase";
import { Sale } from "@/server/db/models/sale";
import { SaleReturn } from "@/server/db/models/sale-return";
import { StockMovement } from "@/server/db/models/stock-movement";

type RateSum = { _id: number; taxable: number; gst: number; net: number; cost: number };
export type GstRow = { rate: number; taxable: number; cgst: number; sgst: number; total: number };

function toRow(rate: number, taxable: number, gst: number): GstRow {
  return { rate, taxable, ...halves(gst), total: taxable + gst };
}

export async function monthReport(actor: Actor, month: string) {
  onlyOwner(actor);
  const { start, end } = monthRange(month);
  const pharmacyId = oid(actor.pharmacyId);
  const inMonth = { pharmacyId, createdAt: { $gte: start, $lt: end } };
  const byRate = [
    { $unwind: "$items" as const },
    {
      $group: {
        _id: "$items.gstRate",
        taxable: { $sum: "$items.taxable" },
        gst: { $sum: "$items.gst" },
        net: { $sum: "$items.net" },
        cost: { $sum: "$items.cost" },
      },
    },
  ];
  const [sales, returns, saleTotals, returnTotals, putBack, purchases, losses] = await Promise.all([
    Sale.aggregate<RateSum>([{ $match: inMonth }, ...byRate]),
    SaleReturn.aggregate<RateSum>([{ $match: inMonth }, ...byRate]),
    Sale.aggregate<{ total: number; roundOff: number; count: number }>([
      { $match: inMonth },
      { $group: { _id: null, total: { $sum: "$total" }, roundOff: { $sum: "$roundOff" }, count: { $sum: 1 } } },
    ]),
    SaleReturn.aggregate<{ refund: number; roundOff: number }>([
      { $match: inMonth },
      { $group: { _id: null, refund: { $sum: "$refund" }, roundOff: { $sum: "$roundOff" } } },
    ]),
    SaleReturn.aggregate<{ cost: number }>([
      { $match: { ...inMonth, restocked: true } },
      { $unwind: "$items" },
      { $group: { _id: null, cost: { $sum: "$items.cost" } } },
    ]),
    // A purchase belongs to the month on the supplier's bill.
    Purchase.aggregate<RateSum>([
      { $match: { pharmacyId, isCancelled: false, billDate: { $gte: `${month}-01`, $lte: `${month}-31` } } },
      { $unwind: "$items" },
      { $group: { _id: "$items.gstRate", taxable: { $sum: "$items.amount" }, gst: { $sum: "$items.gst" } } },
    ]),
    StockMovement.aggregate<{ value: number }>([
      { $match: { ...inMonth, kind: "ADJUST", reason: { $in: ["EXPIRED", "DAMAGED", "COUNT"] } } },
      { $group: { _id: null, value: { $sum: "$value" } } },
    ]),
  ]);

  const rates = [...new Set([...sales, ...returns].map((r) => r._id))].sort((a, b) => b - a);
  const saleRows = rates.map((rate) => {
    const sold = sales.find((s) => s._id === rate);
    const back = returns.find((s) => s._id === rate);
    return toRow(rate, (sold?.taxable ?? 0) - (back?.taxable ?? 0), (sold?.gst ?? 0) - (back?.gst ?? 0));
  });
  const purchaseRows = purchases.sort((a, b) => b._id - a._id).map((p) => toRow(p._id, p.taxable, p.gst));
  const gstOf = (rows: GstRow[]) => rows.reduce((n, r) => n + r.cgst + r.sgst, 0);

  const billed = saleTotals[0]?.total ?? 0;
  const refunded = returnTotals[0]?.refund ?? 0;
  const roundOff = (saleTotals[0]?.roundOff ?? 0) - (returnTotals[0]?.roundOff ?? 0);
  const salesBeforeGst = saleRows.reduce((n, r) => n + r.taxable, 0);
  const cost = sales.reduce((n, s) => n + s.cost, 0) - (putBack[0]?.cost ?? 0);
  const lost = -(losses[0]?.value ?? 0);
  return {
    bills: saleTotals[0]?.count ?? 0,
    billed,
    refunded,
    saleRows,
    purchaseRows,
    roundOff,
    gstToPay: gstOf(saleRows) - gstOf(purchaseRows),
    salesBeforeGst,
    cost,
    lost,
    profit: salesBeforeGst + roundOff - cost - lost,
  };
}

export type RegisterRow = {
  id: string;
  date: string;
  bill: number;
  patient: string;
  phone: string;
  doctor: string;
  medicine: string;
  batch: string;
  expiry: string;
  qty: number;
  returned: number;
};

export async function prescriptionRegister(actor: Actor, month: string, limit?: number): Promise<RegisterRow[]> {
  onlyOwner(actor);
  const { start, end } = monthRange(month);
  const query = Sale.find({
    pharmacyId: actor.pharmacyId,
    createdAt: { $gte: start, $lt: end },
    "items.needsPrescription": true,
  }).sort({ number: -1 });
  if (limit) query.limit(limit);
  const sales = await query.lean();
  return sales.flatMap((s) =>
    s.items
      .filter((i) => i.needsPrescription)
      .map((i) => ({
        id: String(i._id),
        date: dayOf(s.createdAt),
        bill: s.number,
        patient: s.customerName || "Not written",
        phone: s.customerPhone ?? "",
        doctor: s.doctorName ?? "",
        medicine: i.brand,
        batch: i.batchNo,
        expiry: formatExpiry(i.expiry),
        qty: i.qty,
        returned: i.returnedQty,
      })),
  );
}

// ---- Files

type Cell = string | number;

// A cell that starts with = + - or @ would run as a formula in Excel, so text
// that was typed by people gets a quote mark in front.
function cell(value: Cell) {
  if (typeof value === "number") return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}
// The first character tells Excel that the file has Hindi letters.
export const toCsv = (rows: Cell[][]) => "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n");

export async function registerCsv(actor: Actor, month: string) {
  const rows = await prescriptionRegister(actor, month);
  return toCsv([
    ["Date", "Bill", "Patient", "Phone", "Doctor", "Medicine", "Batch", "Expiry", "Quantity", "Returned"],
    ...rows.map((r) => [r.date, r.bill, r.patient, r.phone, r.doctor, r.medicine, r.batch, r.expiry, r.qty, r.returned]),
  ]);
}

type TaxItem = { gstRate: number; taxable: number; gst: number };
const rupees = (paise: number) => paise / 100;

function rateLines(items: TaxItem[], sign: 1 | -1) {
  const sums = new Map<number, { taxable: number; gst: number }>();
  for (const item of items) {
    const sum = sums.get(item.gstRate) ?? { taxable: 0, gst: 0 };
    sums.set(item.gstRate, { taxable: sum.taxable + item.taxable, gst: sum.gst + item.gst });
  }
  return [...sums].map(([rate, s]) => {
    const { cgst, sgst } = halves(s.gst);
    return [rate, rupees(sign * s.taxable), rupees(sign * cgst), rupees(sign * sgst)];
  });
}

// One line for each bill and GST rate. Returns are listed with minus amounts.
export async function salesCsv(actor: Actor, month: string) {
  onlyOwner(actor);
  const { start, end } = monthRange(month);
  const inMonth = { pharmacyId: actor.pharmacyId as unknown as Types.ObjectId, createdAt: { $gte: start, $lt: end } };
  const [sales, returns] = await Promise.all([
    Sale.find(inMonth).sort({ number: 1 }).lean(),
    SaleReturn.find(inMonth).sort({ createdAt: 1 }).lean(),
  ]);
  const rows: Cell[][] = [["Type", "Bill", "Date", "Customer", "Payment", "GST %", "Before GST", "CGST", "SGST", "Round off", "Bill total"]];
  for (const s of sales) {
    rateLines(s.items, 1).forEach((line, i) =>
      // The total is only on the first line of a bill, so the column can be added up.
      rows.push(["Sale", s.number, dayOf(s.createdAt), s.customerName ?? "", PAY_METHODS[s.method], ...line, i ? 0 : rupees(s.roundOff), i ? 0 : rupees(s.total)]),
    );
  }
  for (const r of returns) {
    rateLines(r.items, -1).forEach((line, i) =>
      rows.push(["Return", r.billNumber, dayOf(r.createdAt), "", PAY_METHODS[r.method], ...line, i ? 0 : rupees(-r.roundOff), i ? 0 : rupees(-r.refund)]),
    );
  }
  return toCsv(rows);
}
