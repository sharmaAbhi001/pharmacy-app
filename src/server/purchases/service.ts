import mongoose from "mongoose";
import { calculatePurchase } from "@/lib/bill-math";
import { dayOf, expiryNow, isDay, parseExpiry } from "@/lib/dates";
import { parseMoney } from "@/lib/money";
import { PURCHASE_KEYS, type PurchaseMethod } from "@/lib/options";
import { onlyOwner, parseId, type Actor } from "@/server/actor";
import { Batch } from "@/server/db/models/batch";
import { Medicine } from "@/server/db/models/medicine";
import { Purchase } from "@/server/db/models/purchase";
import { addToBalance, findOrCreateParty } from "@/server/dues/service";
import { isDuplicate, UserError } from "@/server/errors";
import { keyOf } from "@/server/medicines/service";
import { costOf, recordMovements, type Movement } from "@/server/stock/service";

// Everything arrives as typed text, because people also paste and import it.
export type PurchaseRow = {
  medicine: string;
  batch: string;
  expiry: string;
  packs: string;
  free: string;
  rate: string;
  discount: string;
  mrp: string;
};
export type PurchaseInput = {
  supplier: string;
  billNo: string;
  billDate: string;
  method: PurchaseMethod;
  rows: PurchaseRow[];
};
export type RowProblem = { row: number; field: keyof PurchaseRow; message: string };

export class PurchaseError extends UserError {
  constructor(public problems: RowProblem[]) {
    super("Fix the cells marked in red.");
  }
}

async function parseRows(actor: Actor, rows: PurchaseRow[]) {
  const medicines = await Medicine.find({
    pharmacyId: actor.pharmacyId,
    brandKey: { $in: rows.map((r) => keyOf(r.medicine)) },
  }).lean();
  const byKey = new Map(medicines.map((m) => [m.brandKey, m]));
  const problems: RowProblem[] = [];
  const seen = new Set<string>();
  const now = expiryNow(new Date());

  const lines = rows.map((row, index) => {
    const fail = (field: keyof PurchaseRow, message: string) => problems.push({ row: index, field, message });
    const count = (text: string) => (/^\d{1,6}$/.test(text.trim()) ? Number(text) : null);
    const medicine = byKey.get(keyOf(row.medicine));
    if (!row.medicine.trim()) fail("medicine", "Choose a medicine");
    else if (!medicine) fail("medicine", "Not in your medicine list");
    const batchNo = row.batch.trim().toUpperCase();
    if (!batchNo) fail("batch", "Add a batch");
    if (seen.has(`${medicine?._id}|${batchNo}`)) fail("batch", "Same batch twice");
    seen.add(`${medicine?._id}|${batchNo}`);
    const expiry = parseExpiry(row.expiry);
    if (!expiry) fail("expiry", "Like 08/2028");
    else if (expiry < now) fail("expiry", "Already expired");
    const packs = count(row.packs);
    const free = row.free.trim() ? count(row.free) : 0;
    if (packs === null || (packs === 0 && !free)) fail("packs", "Enter packs");
    if (free === null) fail("free", "Whole number");
    const rate = parseMoney(row.rate);
    const mrp = parseMoney(row.mrp);
    if (rate === null) fail("rate", "Like 85.00");
    if (!mrp) fail("mrp", "Like 119.00");
    if (rate !== null && mrp && rate > mrp) fail("rate", "More than MRP");
    const discountPercent = row.discount.trim() ? Number(row.discount) : 0;
    if (!(discountPercent >= 0 && discountPercent <= 100)) fail("discount", "0 to 100");
    return { medicine: medicine!, batchNo, expiry: expiry!, packs: packs!, freePacks: free!, rate: rate!, mrp: mrp!, discountPercent };
  });
  if (problems.length) throw new PurchaseError(problems);
  return lines;
}

export async function savePurchase(actor: Actor, input: PurchaseInput): Promise<{ id: string; packs: number }> {
  const supplier = input.supplier.trim().slice(0, 120);
  const billNo = input.billNo.trim().toUpperCase().slice(0, 60);
  if (!supplier) throw new UserError("Enter the supplier’s name.", "supplier");
  if (!billNo) throw new UserError("Enter the supplier’s bill number.", "billNo");
  if (!isDay(input.billDate) || input.billDate > dayOf(new Date())) {
    throw new UserError("Enter a bill date that is not in the future.", "billDate");
  }
  if (!PURCHASE_KEYS.includes(input.method)) throw new UserError("Choose a payment.", "method");
  if (!input.rows.length) throw new UserError("Add at least one medicine.");
  if (input.rows.length > 300) throw new UserError("Enter 300 rows or fewer in one purchase.");

  const lines = await parseRows(actor, input.rows);
  const sums = calculatePurchase(lines.map((l) => ({ ...l, gstRate: l.medicine.gstRate })));
  const purchaseId = new mongoose.Types.ObjectId();

  try {
    await mongoose.connection.transaction(async (session) => {
      const supplierId = await findOrCreateParty(session, actor, "SUPPLIER", keyOf(supplier), { name: supplier });
      const movements: Movement[] = [];
      const items = [];

      for (const [index, line] of lines.entries()) {
        const { medicine } = line;
        const units = (line.packs + line.freePacks) * medicine.unitsPerPack;
        const paid = sums.items[index].amount;
        const key = { pharmacyId: actor.pharmacyId, medicineId: medicine._id, batchNo: line.batchNo };
        const old = await Batch.findOne(key).session(session).lean();
        if (old && old.expiry !== line.expiry) {
          throw new PurchaseError([{ row: index, field: "expiry", message: "Differs from the saved batch" }]);
        }
        if (old && old.mrp !== line.mrp) {
          throw new PurchaseError([{ row: index, field: "mrp", message: "Differs from the saved batch" }]);
        }
        // Free packs bring the average cost of a pack down.
        const oldUnits = old?.quantity ?? 0;
        const cost = Math.round(((old?.cost ?? 0) * oldUnits + paid * medicine.unitsPerPack) / (oldUnits + units));
        const batch = await Batch.findOneAndUpdate(
          key,
          { $inc: { quantity: units }, $set: { cost, ptr: line.rate, expiry: line.expiry, mrp: line.mrp }, $setOnInsert: { createdAt: new Date() } },
          { session, upsert: true, returnDocument: "after" },
        ).lean();
        movements.push({ medicineId: medicine._id, batchId: batch!._id, change: units, value: paid, kind: "PURCHASE", refId: purchaseId });
        items.push({
          medicineId: medicine._id,
          batchId: batch!._id,
          brand: medicine.brand,
          batchNo: line.batchNo,
          expiry: line.expiry,
          packs: line.packs,
          freePacks: line.freePacks,
          unitsPerPack: medicine.unitsPerPack,
          rate: line.rate,
          discountPercent: line.discountPercent,
          mrp: line.mrp,
          gstRate: medicine.gstRate,
          ...sums.items[index],
        });
      }

      await Purchase.create(
        [
          {
            _id: purchaseId,
            pharmacyId: actor.pharmacyId,
            supplierId,
            supplierName: supplier,
            billNo,
            billDate: input.billDate,
            items,
            taxable: sums.taxable,
            gst: sums.gst,
            roundOff: sums.roundOff,
            total: sums.total,
            method: input.method,
            userId: actor.id,
          },
        ],
        { session },
      );
      await recordMovements(session, actor, movements);
      if (input.method === "DUE") {
        await addToBalance(session, actor, supplierId, {
          kind: "PURCHASE",
          amount: sums.total,
          label: `Purchase, bill ${billNo}`,
          refId: purchaseId,
        });
      }
    });
  } catch (error) {
    if (isDuplicate(error)) throw new UserError("This supplier bill is already saved.", "billNo");
    throw error;
  }
  return { id: String(purchaseId), packs: lines.reduce((sum, l) => sum + l.packs + l.freePacks, 0) };
}

export async function listPurchases(actor: Actor, page: number) {
  const match = { pharmacyId: actor.pharmacyId };
  const size = 50;
  const [rows, total] = await Promise.all([
    Purchase.find(match).select("-items").sort({ billDate: -1, _id: -1 }).skip((page - 1) * size).limit(size).lean(),
    Purchase.countDocuments(match),
  ]);
  return {
    rows: rows.map((p) => ({
      id: String(p._id),
      supplier: p.supplierName,
      billNo: p.billNo,
      billDate: p.billDate,
      total: p.total,
      method: p.method,
      isCancelled: p.isCancelled,
    })),
    page,
    pages: Math.max(1, Math.ceil(total / size)),
  };
}

export async function getPurchase(actor: Actor, id: string) {
  const p = await Purchase.findOne({ _id: parseId(id, "This purchase"), pharmacyId: actor.pharmacyId }).lean();
  if (!p) throw new UserError("This purchase was not found.");
  return {
    id: String(p._id),
    supplier: p.supplierName,
    billNo: p.billNo,
    billDate: p.billDate,
    method: p.method,
    isCancelled: p.isCancelled,
    taxable: p.taxable,
    gst: p.gst,
    roundOff: p.roundOff,
    total: p.total,
    items: p.items.map((i) => ({
      id: String(i._id),
      brand: i.brand,
      batchNo: i.batchNo,
      expiry: i.expiry,
      packs: i.packs,
      freePacks: i.freePacks,
      rate: i.rate,
      discountPercent: i.discountPercent,
      mrp: i.mrp,
      amount: i.amount,
    })),
  };
}

// For a purchase that was entered wrongly. It takes the stock back out
// and removes the amount from the supplier's due.
export async function cancelPurchase(actor: Actor, id: string) {
  onlyOwner(actor);
  const _id = parseId(id, "This purchase");
  await mongoose.connection.transaction(async (session) => {
    const purchase = await Purchase.findOneAndUpdate(
      { _id, pharmacyId: actor.pharmacyId, isCancelled: false },
      { isCancelled: true },
      { session, returnDocument: "after" },
    ).lean();
    if (!purchase) throw new UserError("This purchase is already cancelled.");
    const movements: Movement[] = [];
    for (const item of purchase.items) {
      const units = (item.packs + item.freePacks) * item.unitsPerPack;
      const batch = await Batch.findOne({ _id: item.batchId, pharmacyId: actor.pharmacyId }).session(session).lean();
      if (!batch || batch.quantity < units) {
        throw new UserError(`${item.brand}, batch ${item.batchNo} is already partly sold, so this purchase cannot be cancelled.`);
      }
      const left = batch.quantity - units;
      const cost = left
        ? Math.max(0, Math.round((batch.cost * batch.quantity - item.amount * item.unitsPerPack) / left))
        : batch.cost;
      await Batch.updateOne({ _id: batch._id }, { quantity: left, cost }, { session });
      movements.push({
        medicineId: item.medicineId,
        batchId: item.batchId,
        change: -units,
        value: -costOf(batch, item.unitsPerPack, units),
        kind: "PURCHASE_CANCEL",
        refId: _id,
      });
    }
    await recordMovements(session, actor, movements);
    if (purchase.method === "DUE") {
      await addToBalance(session, actor, purchase.supplierId, {
        kind: "PURCHASE_CANCEL",
        amount: -purchase.total,
        label: `Cancelled purchase, bill ${purchase.billNo}`,
        refId: _id,
      });
    }
  });
}
