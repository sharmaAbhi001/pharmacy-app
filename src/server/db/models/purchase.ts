import { Schema } from "mongoose";
import { PURCHASE_KEYS } from "@/lib/options";
import { createdAt, defineModel, ref, whole } from "../define";

const purchaseItemSchema = new Schema({
  medicineId: ref("Medicine"),
  batchId: ref("Batch"),
  brand: { type: String, required: true },
  batchNo: { type: String, required: true },
  expiry: whole,
  packs: whole,
  freePacks: whole,
  unitsPerPack: whole,
  rate: whole,
  discountPercent: { type: Number, required: true },
  mrp: whole,
  gstRate: whole,
  amount: whole,
  gst: whole,
});

const purchaseSchema = new Schema({
  pharmacyId: ref("Pharmacy"),
  supplierId: ref("Party"),
  supplierName: { type: String, required: true },
  billNo: { type: String, required: true, trim: true, uppercase: true },
  billDate: { type: String, required: true },
  items: { type: [purchaseItemSchema], required: true },
  taxable: whole,
  gst: whole,
  roundOff: whole,
  total: whole,
  method: { type: String, enum: PURCHASE_KEYS, required: true },
  isCancelled: { type: Boolean, required: true, default: false },
  userId: ref("User"),
  createdAt,
});
// The same supplier bill cannot be entered twice, unless the first entry was cancelled.
purchaseSchema.index(
  { pharmacyId: 1, supplierId: 1, billNo: 1 },
  { unique: true, partialFilterExpression: { isCancelled: false } },
);
purchaseSchema.index({ pharmacyId: 1, billDate: -1 });

export const Purchase = defineModel("Purchase", purchaseSchema);
