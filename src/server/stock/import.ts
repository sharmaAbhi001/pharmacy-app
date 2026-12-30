import mongoose from "mongoose";
import { parseExpiry } from "@/lib/dates";
import { IMPORT_FIELDS, type ImportField, type ImportRow } from "@/lib/import-columns";
import { parseMoney } from "@/lib/money";
import { CATEGORIES, GST_RATES, UNITS } from "@/lib/options";
import { onlyOwner, oid, type Actor } from "@/server/actor";
import { Batch } from "@/server/db/models/batch";
import { Medicine } from "@/server/db/models/medicine";
import { StockCheck } from "@/server/db/models/stock-check";
import { isDuplicate, UserError } from "@/server/errors";
import { keyOf, searchTextOf } from "@/server/medicines/service";
import { costOf, recordMovements, type Movement } from "./service";

export const MAX_ROWS = 5000;

export type ImportProblem = { row: number; field: ImportField; message: string };
export type ImportChange = { medicine: string; batch: string; expiry: number; mrp: number; current: number | null; next: number };
export type ImportCheck = { problems: ImportProblem[]; changes: ImportChange[]; same: number };

type Existing = {
  medicines: Map<string, { _id: unknown; unitsPerPack: number; barcode: string }>;
  barcodes: Map<string, string>;
  batches: Map<string, { quantity: number; expiry: number; mrp: number; ptr: number }>;
};

type Parsed = {
  medicineKey: string;
  isNew: boolean;
  medicine: { brand: string; salt: string; maker: string; category: string; unit: string; unitsPerPack: number; gstRate: number; needsPrescription: boolean; rack: string; barcode: string };
  given: Set<ImportField>;
  batchNo: string;
  expiry: number;
  quantity: number;
  mrp: number;
  ptr: number | null;
};

async function loadExisting(actor: Actor): Promise<Existing> {
  const [medicines, batches] = await Promise.all([
    Medicine.find({ pharmacyId: actor.pharmacyId }).lean(),
    Batch.find({ pharmacyId: actor.pharmacyId }).lean(),
  ]);
  const keys = new Map(medicines.map((m) => [String(m._id), m.brandKey]));
  return {
    medicines: new Map(medicines.map((m) => [m.brandKey, m])),
    barcodes: new Map(medicines.filter((m) => m.barcode).map((m) => [m.barcode, m.brandKey])),
    batches: new Map(batches.map((b) => [`${keys.get(String(b.medicineId))}|${b.batchNo}`, b])),
  };
}

const pick = <T extends string>(list: readonly T[], text: string, other: T): T | null =>
  text ? (list.find((item) => item.toLowerCase() === text.toLowerCase().replace(/s$/, "") || item.toLowerCase() === text.toLowerCase()) ?? null) : other;

function parseRows(rows: ImportRow[], existing: Existing, inPacks: boolean) {
  const problems: ImportProblem[] = [];
  const parsed: Parsed[] = [];
  const seen = new Set<string>();
  const newPacks = new Map<string, number>();
  const barcodes = new Map(existing.barcodes);

  rows.forEach((row, index) => {
    const before = problems.length;
    const fail = (field: ImportField, message: string) => problems.push({ row: index, field, message });
    const medicineKey = keyOf(row.medicine);
    const batchNo = row.batch.trim().toUpperCase();
    const known = existing.medicines.get(medicineKey);

    if (!medicineKey) fail("medicine", "Add a medicine name");
    if (!batchNo) fail("batch", "Add a batch number");
    const pair = `${medicineKey}|${batchNo}`;
    if (medicineKey && batchNo && seen.has(pair)) fail("batch", "This batch is in the file twice");
    seen.add(pair);

    const expiry = parseExpiry(row.expiry);
    if (!expiry) fail("expiry", row.expiry ? "Write it like 08/2028" : "Add an expiry date");
    const quantity = /^\d{1,7}(\.0+)?$/.test(row.quantity) ? Math.trunc(Number(row.quantity)) : null;
    if (quantity === null) fail("quantity", "Use whole numbers only");
    const mrp = parseMoney(row.mrp);
    if (!mrp) fail("mrp", "Add the MRP of one pack");

    // Reads 15, 15's, 15 tablets and 10x15. Something like "100 ml" is not a count, so it is refused.
    const packText = row.pack.match(/^(?:\d+\s*[x*]\s*)?(\d+)\s*(?:['’]?s|tab\w*|cap\w*)?$/i)?.[1] ?? "";
    let unitsPerPack = Number(packText);
    if (known) {
      if (row.pack && unitsPerPack !== known.unitsPerPack) fail("pack", `This medicine has ${known.unitsPerPack} in a pack`);
      unitsPerPack = known.unitsPerPack;
    } else if (medicineKey) {
      const earlier = newPacks.get(medicineKey);
      if (!earlier && !row.salt) fail("salt", "Add the salt of this new medicine");
      if (!earlier && (!unitsPerPack || unitsPerPack > 10000)) fail("pack", "Add how many are in one pack");
      if (earlier && row.pack && unitsPerPack !== earlier) fail("pack", "The pack size differs from the row above");
      if (earlier) unitsPerPack = earlier;
      else if (unitsPerPack) newPacks.set(medicineKey, unitsPerPack);
    }

    const ptr = row.price ? parseMoney(row.price) : null;
    if (row.price && ptr === null) fail("price", "Write it like 85.00");
    else if (!row.price && !existing.batches.has(pair)) fail("price", "Add the purchase price of one pack");
    else if (ptr !== null && mrp && ptr > mrp) fail("price", "This is more than the MRP");

    const gstRate = row.gst ? Number(row.gst.replace("%", "")) : 5;
    if (!(GST_RATES as readonly number[]).includes(gstRate)) fail("gst", `Use ${GST_RATES.join(", ")}`);
    // With no unit in the file, one in a pack is most likely a tube or bottle, not a tablet.
    const single = unitsPerPack === 1;
    const category = pick(CATEGORIES, row.category, single ? "Other" : "Tablets");
    if (!category) fail("category", "This type is not in the list");
    const unit = pick(UNITS, row.unit, single ? "piece" : "tablet");
    if (!unit) fail("unit", "This unit is not in the list");
    if (row.prescription && !/^(y|yes|n|no|true|false|1|0)$/i.test(row.prescription)) fail("prescription", "Write Yes or No");
    if (row.barcode) {
      const owner = barcodes.get(row.barcode);
      if (owner && owner !== medicineKey) fail("barcode", "Another medicine has this barcode");
      barcodes.set(row.barcode, medicineKey);
    }

    if (problems.length === before) {
      parsed.push({
        medicineKey,
        isNew: !known,
        medicine: {
          brand: row.medicine.trim(),
          salt: row.salt,
          maker: row.maker,
          category: category!,
          unit: unit!,
          unitsPerPack,
          gstRate,
          needsPrescription: /^(y|yes|true|1)$/i.test(row.prescription),
          rack: row.rack,
          barcode: row.barcode,
        },
        given: new Set(IMPORT_FIELDS.filter((field) => row[field])),
        batchNo,
        expiry: expiry!,
        quantity: quantity! * (inPacks ? unitsPerPack : 1),
        mrp: mrp!,
        ptr,
      });
    }
  });
  return { problems, parsed };
}

function guard(actor: Actor, rows: ImportRow[]) {
  onlyOwner(actor);
  if (!rows.length) throw new UserError("This file has no rows.");
  if (rows.length > MAX_ROWS) throw new UserError(`Import ${MAX_ROWS} rows or fewer at a time.`);
}

const isSame = (p: Parsed, b: { quantity: number; expiry: number; mrp: number; ptr: number }) =>
  b.quantity === p.quantity && b.expiry === p.expiry && b.mrp === p.mrp && (p.ptr === null || b.ptr === p.ptr);

// Many billing programs count stock in strips, while this app counts single tablets.
export async function checkImport(actor: Actor, rows: ImportRow[], inPacks = false): Promise<ImportCheck> {
  guard(actor, rows);
  const existing = await loadExisting(actor);
  const { problems, parsed } = parseRows(rows, existing, inPacks);
  const changes: ImportChange[] = [];
  for (const p of parsed) {
    const batch = existing.batches.get(`${p.medicineKey}|${p.batchNo}`);
    if (batch && isSame(p, batch)) continue;
    changes.push({ medicine: p.medicine.brand, batch: p.batchNo, expiry: p.expiry, mrp: p.mrp, current: batch?.quantity ?? null, next: p.quantity });
  }
  return { problems, changes, same: parsed.length - changes.length };
}

// The file is a stock count: each quantity replaces the one in the app.
// Batches that are not in the file stay as they are.
export async function saveImport(actor: Actor, rows: ImportRow[], inPacks = false): Promise<number> {
  guard(actor, rows);
  const { problems, parsed } = parseRows(rows, await loadExisting(actor), inPacks);
  if (problems.length) throw new UserError("Some rows need a fix. Check the file again.");
  const pharmacyId = oid(actor.pharmacyId);
  let changed = 0;

  try {
    await mongoose.connection.transaction(async (session) => {
      changed = 0;
      const seen = new Set<string>();
      const writes = [];
      for (const p of parsed) {
        if (seen.has(p.medicineKey)) continue;
        seen.add(p.medicineKey);
        const m = p.medicine;
        if (p.isNew) {
          const document = {
            ...m,
            pharmacyId,
            brandKey: p.medicineKey,
            saltKey: keyOf(m.salt),
            searchText: searchTextOf(m),
            reorderLevel: 10,
            isListed: true,
            createdAt: new Date(),
          };
          writes.push({ insertOne: { document } });
        } else if (p.given.has("rack")) {
          // For a medicine that exists, a stock count only updates where it is kept.
          writes.push({ updateOne: { filter: { pharmacyId, brandKey: p.medicineKey }, update: { $set: { rack: m.rack } } } });
        }
      }
      if (writes.length) await Medicine.bulkWrite(writes, { session });

      // Read again inside the transaction. If a bill changes one of these
      // batches meanwhile, MongoDB makes this whole step run again.
      const medicines = await Medicine.find({ pharmacyId, brandKey: { $in: [...seen] } }).session(session).lean();
      const byKey = new Map(medicines.map((m) => [m.brandKey, m]));
      const batches = await Batch.find({ pharmacyId, medicineId: { $in: medicines.map((m) => m._id) } }).session(session).lean();
      const byPair = new Map(batches.map((b) => [`${b.medicineId}|${b.batchNo}`, b]));

      const batchWrites = [];
      const movements: Movement[] = [];
      for (const p of parsed) {
        const medicine = byKey.get(p.medicineKey)!;
        const old = byPair.get(`${medicine._id}|${p.batchNo}`);
        if (old && isSame(p, old)) continue;
        changed++;
        const batchId = old?._id ?? new mongoose.Types.ObjectId();
        const ptr = p.ptr ?? old!.ptr;
        const cost = old && old.ptr === ptr ? old.cost : ptr;
        const values = { quantity: p.quantity, expiry: p.expiry, mrp: p.mrp, ptr, cost };
        batchWrites.push(
          old
            ? { updateOne: { filter: { _id: batchId }, update: { $set: values } } }
            : {
                insertOne: {
                  document: { _id: batchId, pharmacyId, medicineId: medicine._id, batchNo: p.batchNo, ...values, createdAt: new Date() },
                },
              },
        );
        const change = p.quantity - (old?.quantity ?? 0);
        if (change) {
          movements.push({
            medicineId: medicine._id,
            batchId,
            change,
            value: costOf({ cost }, medicine.unitsPerPack, change),
            kind: "IMPORT",
          });
        }
      }
      if (batchWrites.length) await Batch.bulkWrite(batchWrites, { session });
      await recordMovements(session, actor, movements);
      await StockCheck.create(
        [{ pharmacyId, source: "IMPORT", itemsChanged: changed, userId: actor.id, userName: actor.name }],
        { session },
      );
    });
  } catch (error) {
    if (isDuplicate(error)) throw new UserError("The medicine list changed during the import. Try again.");
    throw error;
  }
  return changed;
}
