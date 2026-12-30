import mongoose from "mongoose";
import { inject } from "vitest";
import type { ImportRow } from "@/lib/import-columns";
import type { Actor } from "@/server/actor";
import { connectDb } from "@/server/db/connect";
import { prepareDatabase } from "@/server/db/models";
import { Batch } from "@/server/db/models/batch";
import { LedgerEntry } from "@/server/db/models/ledger-entry";
import { Medicine } from "@/server/db/models/medicine";
import { Party } from "@/server/db/models/party";
import { Pharmacy } from "@/server/db/models/pharmacy";
import { StockMovement } from "@/server/db/models/stock-movement";
import { saveImport } from "@/server/stock/import";

// Each test file gets a database of its own, because files run side by side.
export async function startDb(name: string) {
  const uri = new URL(inject("mongoUri"));
  uri.pathname = `/${name}`;
  process.env.MONGODB_URI = uri.toString();
  await connectDb();
  await prepareDatabase();
}
export const stopDb = () => mongoose.disconnect();
export async function clearDb() {
  for (const model of Object.values(mongoose.models)) await model.deleteMany({});
}

export async function newShop(): Promise<{ owner: Actor; staff: Actor }> {
  const shop = await Pharmacy.create({ name: "Arogya" });
  const actor = (role: Actor["role"], name: string): Actor => ({
    id: String(new mongoose.Types.ObjectId()),
    name,
    role,
    pharmacyId: String(shop._id),
  });
  return { owner: actor("OWNER", "Sunita"), staff: actor("STAFF", "Amit") };
}

export const row = (values: Partial<ImportRow>): ImportRow => ({
  medicine: "Dolo 650", salt: "Paracetamol 650 mg", maker: "Micro Labs", category: "Tablets", unit: "tablet", pack: "15",
  batch: "DL1", expiry: "12/2090", quantity: "150", free: "", mrp: "30.00", price: "21.00", discount: "", gst: "5",
  prescription: "No", rack: "A1", barcode: "",
  ...values,
});

export const addStock = (owner: Actor, ...rows: Partial<ImportRow>[]) => saveImport(owner, rows.map(row));

export async function batchOf(actor: Actor, batchNo: string) {
  const batch = await Batch.findOne({ pharmacyId: actor.pharmacyId, batchNo }).lean();
  if (!batch) throw new Error(`No batch ${batchNo}`);
  return { ...batch, id: String(batch._id) };
}

// The two promises the whole app rests on: every batch equals its stock
// history, and every balance equals its ledger.
export async function checkBooks() {
  const wrong: string[] = [];
  for (const batch of await Batch.find().lean()) {
    const moves = await StockMovement.find({ batchId: batch._id }).lean();
    const sum = moves.reduce((n, m) => n + m.change, 0);
    if (sum !== batch.quantity || batch.quantity < 0) wrong.push(`${batch.batchNo}: ${batch.quantity} but history says ${sum}`);
  }
  for (const party of await Party.find().lean()) {
    const entries = await LedgerEntry.find({ partyId: party._id }).lean();
    const sum = entries.reduce((n, e) => n + e.amount, 0);
    if (sum !== party.balance) wrong.push(`${party.name}: ${party.balance} but ledger says ${sum}`);
  }
  return wrong;
}

export const medicineId = async (actor: Actor, brand: string) =>
  String((await Medicine.findOne({ pharmacyId: actor.pharmacyId, brand }).lean())!._id);
