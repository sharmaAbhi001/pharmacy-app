import mongoose, { type ClientSession } from "mongoose";
import { calculatePurchase } from "@/lib/bill-math";
import { dayOf, expiryInput, expiryNow, isDay, parseExpiry } from "@/lib/dates";
import { moneyInput, parseMoney } from "@/lib/money";
import { CATEGORIES, packSize, PURCHASE_KEYS, UNIT_OF, type PurchaseMethod } from "@/lib/options";
import { oid, onlyOwner, parseId, type Actor } from "@/server/actor";
import { Batch } from "@/server/db/models/batch";
import { Medicine } from "@/server/db/models/medicine";
import { Purchase } from "@/server/db/models/purchase";
import { addToBalance, findOrCreateParty } from "@/server/dues/service";
import { isDuplicate, UserError } from "@/server/errors";
import { keyOf, searchTextOf } from "@/server/medicines/service";
import type { MovementKind } from "@/server/db/models/stock-movement";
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
  // Only for a medicine that is not in the list yet. It is added together with its stock.
  salt?: string;
  pack?: string;
  category?: string;
  prescription?: string;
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
    super("Fix the boxes marked in red.");
  }
}

async function parseRows(actor: Actor, rows: PurchaseRow[]) {
  const medicines = await Medicine.find({
    pharmacyId: actor.pharmacyId,
    brandKey: { $in: rows.map((r) => keyOf(r.medicine)) },
  }).lean();
  const byKey = new Map(medicines.map((m) => [m.brandKey, m]));
  const problems: RowProblem[] = [];
  const added = new Map<string, NewMedicine>();
  const seen = new Set<string>();
  const now = expiryNow(new Date());

  const lines = rows.map((row, index) => {
    const fail = (field: keyof PurchaseRow, message: string) => problems.push({ row: index, field, message });
    const count = (text: string) => (/^\d{1,6}$/.test(text.trim()) ? Number(text) : null);
    const brandKey = keyOf(row.medicine);
    let medicine: NewMedicine | undefined = byKey.get(brandKey) ?? added.get(brandKey);
    if (!brandKey) fail("medicine", "Enter the medicine");
    else if (!medicine) {
      const unitsPerPack = packSize(row.pack ?? "");
      const category = CATEGORIES.find((c) => c === row.category) ?? (unitsPerPack === 1 ? "Other" : "Tablets");
      const salt = (row.salt ?? "").trim();
      if (!salt) fail("salt", "Enter the salt");
      if (!unitsPerPack || unitsPerPack > 10000) fail("pack", "Enter how many");
      const brand = row.medicine.trim().replace(/\s+/g, " ").slice(0, 100);
      medicine = {
        _id: new mongoose.Types.ObjectId(),
        brand,
        brandKey,
        salt,
        saltKey: keyOf(salt),
        searchText: searchTextOf({ brand, salt }),
        category,
        unit: UNIT_OF[category],
        unitsPerPack,
        gstRate: 5,
        reorderLevel: unitsPerPack > 1 ? unitsPerPack * 2 : 5,
        needsPrescription: /^(y|yes|true|1)$/i.test(row.prescription ?? ""),
        isListed: true,
      };
      added.set(brandKey, medicine);
    }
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
  return { lines, added: [...added.values()] };
}

type NewMedicine = {
  _id: mongoose.Types.ObjectId;
  brand: string;
  brandKey: string;
  salt: string;
  saltKey: string;
  searchText: string;
  category: string;
  unit: string;
  unitsPerPack: number;
  gstRate: number;
  reorderLevel: number;
  needsPrescription: boolean;
  isListed: boolean;
};
type Parsed = Awaited<ReturnType<typeof parseRows>>;

// Adds the new medicines and puts every line into its batch. Runs inside the caller's transaction.
async function putInStock(session: ClientSession, actor: Actor, { lines, added }: Parsed, amounts: { amount: number }[], kind: MovementKind, refId?: mongoose.Types.ObjectId) {
  if (added.length) {
    await Medicine.insertMany(added.map((m) => ({ ...m, pharmacyId: oid(actor.pharmacyId) })), { session });
  }
  const movements: Movement[] = [];
  const batchIds: mongoose.Types.ObjectId[] = [];
  for (const [index, line] of lines.entries()) {
    const { medicine } = line;
    const units = (line.packs + line.freePacks) * medicine.unitsPerPack;
    const paid = amounts[index].amount;
    const key = { pharmacyId: actor.pharmacyId, medicineId: medicine._id, batchNo: line.batchNo };
    const old = await Batch.findOne(key).session(session).lean();
    if (old && old.expiry !== line.expiry) {
      throw new PurchaseError([{ row: index, field: "expiry", message: `This batch is saved with ${expiryInput(old.expiry)}` }]);
    }
    if (old && old.mrp !== line.mrp) {
      throw new PurchaseError([{ row: index, field: "mrp", message: `This batch is saved with ${moneyInput(old.mrp)}` }]);
    }
    // Free packs bring the average cost of a pack down.
    const oldUnits = old?.quantity ?? 0;
    const cost = Math.round(((old?.cost ?? 0) * oldUnits + paid * medicine.unitsPerPack) / (oldUnits + units));
    const batch = await Batch.findOneAndUpdate(
      key,
      { $inc: { quantity: units }, $set: { cost, ptr: line.rate, expiry: line.expiry, mrp: line.mrp }, $setOnInsert: { createdAt: new Date() } },
      { session, upsert: true, returnDocument: "after" },
    ).lean();
    movements.push({ medicineId: medicine._id, batchId: batch!._id, change: units, value: paid, kind, refId });
    batchIds.push(batch!._id);
  }
  await recordMovements(session, actor, movements);
  return batchIds;
}

const packsIn = ({ lines }: Parsed) => lines.reduce((sum, l) => sum + l.packs + l.freePacks, 0);

function checkRows(rows: PurchaseRow[]) {
  if (!rows.length) throw new UserError("Add at least one medicine.");
  if (rows.length > 300) throw new UserError("Enter 300 rows or fewer at a time.");
}

// For stock that was on the shelf before the app was used, so there is no bill to enter.
export async function addShelfStock(actor: Actor, rows: PurchaseRow[]): Promise<{ packs: number }> {
  onlyOwner(actor);
  checkRows(rows);
  const parsed = await parseRows(actor, rows);
  const sums = calculatePurchase(parsed.lines.map((l) => ({ ...l, gstRate: l.medicine.gstRate })));
  try {
    await mongoose.connection.transaction(async (session) => {
      await putInStock(session, actor, parsed, sums.items, "IMPORT");
    });
  } catch (error) {
    if (isDuplicate(error)) throw new UserError("The medicine list changed while you were typing. Save again.");
    throw error;
  }
  return { packs: packsIn(parsed) };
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
  checkRows(input.rows);

  const parsed = await parseRows(actor, input.rows);
  const { lines } = parsed;
  const sums = calculatePurchase(lines.map((l) => ({ ...l, gstRate: l.medicine.gstRate })));
  const purchaseId = new mongoose.Types.ObjectId();

  try {
    await mongoose.connection.transaction(async (session) => {
      const supplierId = await findOrCreateParty(session, actor, "SUPPLIER", keyOf(supplier), { name: supplier });
      const batchIds = await putInStock(session, actor, parsed, sums.items, "PURCHASE", purchaseId);
      const items = lines.map((line, index) => ({
        medicineId: line.medicine._id,
        batchId: batchIds[index],
        brand: line.medicine.brand,
        batchNo: line.batchNo,
        expiry: line.expiry,
        packs: line.packs,
        freePacks: line.freePacks,
        unitsPerPack: line.medicine.unitsPerPack,
        rate: line.rate,
        discountPercent: line.discountPercent,
        mrp: line.mrp,
        gstRate: line.medicine.gstRate,
        ...sums.items[index],
      }));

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
    if (isDuplicate(error)) {
      if (String(error).includes("brandKey")) throw new UserError("The medicine list changed while you were typing. Save again.");
      throw new UserError("This supplier bill is already saved.", "billNo");
    }
    throw error;
  }
  return { id: String(purchaseId), packs: packsIn(parsed) };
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
