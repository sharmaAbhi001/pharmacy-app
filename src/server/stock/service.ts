import mongoose, { type ClientSession, type Types } from "mongoose";
import { addMonths, expiryNow } from "@/lib/dates";
import { ADJUST_KEYS, ADJUST_REASONS, type AdjustReason } from "@/lib/options";
import { onlyOwner, parseId, type Actor } from "@/server/actor";
import { Batch } from "@/server/db/models/batch";
import { Medicine } from "@/server/db/models/medicine";
import { StockCheck } from "@/server/db/models/stock-check";
import { StockMovement, type MovementKind } from "@/server/db/models/stock-movement";
import { UserError } from "@/server/errors";

export const costOf = (batch: { cost: number }, unitsPerPack: number, units: number) =>
  Math.round((batch.cost * units) / unitsPerPack);

export type Movement = {
  medicineId: Types.ObjectId;
  batchId: Types.ObjectId;
  change: number;
  value: number;
  kind: MovementKind;
  reason?: string;
  note?: string;
  refId?: Types.ObjectId;
};

// Always called inside the same transaction that changes the batches.
export async function recordMovements(session: ClientSession, actor: Actor, movements: Movement[]) {
  if (!movements.length) return;
  await StockMovement.insertMany(
    movements.map((m) => ({ ...m, pharmacyId: actor.pharmacyId, userId: actor.id })),
    { session },
  );
}

// The only way to take stock out of a batch. The quantity is checked and reduced in
// one step, so two counters can never sell the same last strip.
export async function takeFromBatch(session: ClientSession, actor: Actor, batchId: Types.ObjectId, units: number) {
  return Batch.findOneAndUpdate(
    {
      _id: batchId,
      pharmacyId: actor.pharmacyId,
      quantity: { $gte: units },
      expiry: { $gte: expiryNow(new Date()) },
    },
    { $inc: { quantity: -units } },
    { session, returnDocument: "after" },
  ).lean();
}

export type BatchStatus = "expired" | "soon" | "ok";
export type BatchRow = {
  id: string;
  medicineId: string;
  brand: string;
  unit: string;
  rack: string;
  batchNo: string;
  expiry: number;
  quantity: number;
  mrp: number;
  status: BatchStatus;
};
export type BatchTab = "all" | "soon" | "expired";
const BATCH_PAGE = 100;

export async function listBatches(actor: Actor, filter: { tab: BatchTab; medicineId?: string; page?: number }) {
  const now = expiryNow(new Date());
  const soon = addMonths(now, 3);
  const inStock = { pharmacyId: actor.pharmacyId, quantity: { $gt: 0 } };
  const ranges = { all: {}, soon: { expiry: { $gte: now, $lte: soon } }, expired: { expiry: { $lt: now } } };
  const [all, soonCount, expired] = await Promise.all([
    Batch.countDocuments(inStock),
    Batch.countDocuments({ ...inStock, ...ranges.soon }),
    Batch.countDocuments({ ...inStock, ...ranges.expired }),
  ]);

  const match = filter.medicineId
    ? { pharmacyId: actor.pharmacyId, medicineId: parseId(filter.medicineId, "This medicine") }
    : { ...inStock, ...ranges[filter.tab] };
  const total = await Batch.countDocuments(match);
  const page = Math.max(1, filter.page ?? 1);
  const batches = await Batch.find(match)
    .sort({ expiry: 1, _id: 1 })
    .skip((page - 1) * BATCH_PAGE)
    .limit(BATCH_PAGE)
    .lean();
  const medicines = await Medicine.find({ _id: { $in: batches.map((b) => b.medicineId) } }).lean();
  const byId = new Map(medicines.map((m) => [String(m._id), m]));

  const rows = batches.map((b): BatchRow => {
    const medicine = byId.get(String(b.medicineId))!;
    return {
      id: String(b._id),
      medicineId: String(b.medicineId),
      brand: medicine.brand,
      unit: medicine.unit,
      rack: medicine.rack,
      batchNo: b.batchNo,
      expiry: b.expiry,
      quantity: b.quantity,
      mrp: b.mrp,
      status: b.expiry < now ? "expired" : b.expiry <= soon ? "soon" : "ok",
    };
  });
  return { rows, counts: { all, soon: soonCount, expired }, page, pages: Math.max(1, Math.ceil(total / BATCH_PAGE)) };
}

export async function adjustBatch(
  actor: Actor,
  input: { batchId: string; seen: number; quantity: number; reason: AdjustReason; note: string },
) {
  onlyOwner(actor);
  const _id = parseId(input.batchId, "This batch");
  if (!ADJUST_KEYS.includes(input.reason)) throw new UserError("Choose a reason.");
  if (!Number.isSafeInteger(input.quantity) || input.quantity < 0 || input.quantity > 10_000_000) {
    throw new UserError("Enter a whole number.", "quantity");
  }
  const change = input.quantity - input.seen;
  if (change === 0) throw new UserError("This is the quantity already in stock.", "quantity");
  if (change > 0 && input.reason !== "COUNT") {
    throw new UserError(`Choose "${ADJUST_REASONS.COUNT}" to add stock.`, "reason");
  }

  await mongoose.connection.transaction(async (session) => {
    // "seen" is the quantity that was on the screen. If a bill changed it since, nothing is saved.
    const batch = await Batch.findOneAndUpdate(
      { _id, pharmacyId: actor.pharmacyId, quantity: input.seen },
      { quantity: input.quantity },
      { session, returnDocument: "after" },
    ).lean();
    if (!batch) throw new UserError("The stock changed while you were editing. Check the quantity again.");
    const medicine = await Medicine.findById(batch.medicineId).session(session).lean();
    await recordMovements(session, actor, [
      {
        medicineId: batch.medicineId,
        batchId: _id,
        change,
        value: costOf(batch, medicine!.unitsPerPack, change),
        kind: "ADJUST",
        reason: input.reason,
        note: input.note.slice(0, 200),
      },
    ]);
  });
}

// ---- Weekly update

export async function markUnchanged(actor: Actor) {
  await StockCheck.create({
    pharmacyId: actor.pharmacyId,
    source: "UNCHANGED",
    itemsChanged: 0,
    userId: actor.id,
    userName: actor.name,
  });
}

// Bills and purchases also keep the website up to date, so they count as an update.
export async function lastStockUpdate(pharmacyId: string): Promise<Date | null> {
  const newest = { createdAt: -1 } as const;
  const [movement, check] = await Promise.all([
    StockMovement.findOne({ pharmacyId }).sort(newest).lean(),
    StockCheck.findOne({ pharmacyId }).sort(newest).lean(),
  ]);
  const times = [movement?.createdAt, check?.createdAt].filter((d) => d != null).map((d) => d.getTime());
  return times.length ? new Date(Math.max(...times)) : null;
}

export async function recentChecks(actor: Actor) {
  const rows = await StockCheck.find({ pharmacyId: actor.pharmacyId }).sort({ createdAt: -1 }).limit(3).lean();
  return rows.map((r) => ({
    id: String(r._id),
    at: r.createdAt,
    by: r.userName,
    text: r.source === "IMPORT" ? `File import, ${r.itemsChanged} changed` : "Stock unchanged",
  }));
}
