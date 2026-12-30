import { Schema } from "mongoose";
import { PAY_KEYS } from "@/lib/options";
import { createdAt, defineModel, ref, whole } from "../define";

// Names, prices and GST are copied from the medicine and batch,
// so an old bill stays the same when they change later.
const saleItemSchema = new Schema({
  medicineId: ref("Medicine"),
  batchId: ref("Batch"),
  brand: { type: String, required: true },
  salt: { type: String, required: true },
  batchNo: { type: String, required: true },
  expiry: whole,
  unit: { type: String, required: true },
  unitsPerPack: whole,
  needsPrescription: { type: Boolean, required: true },
  qty: { ...whole, min: 1 },
  returnedQty: { ...whole, default: 0 },
  mrp: whole,
  gstRate: whole,
  gross: whole,
  net: whole,
  taxable: whole,
  gst: whole,
  cost: whole,
});

const saleSchema = new Schema({
  pharmacyId: ref("Pharmacy"),
  number: whole,
  // Made by the billing screen. Saving twice with one key gives one bill.
  key: { type: String, required: true },
  customerId: { type: Schema.Types.ObjectId, ref: "Party" },
  customerName: { type: String, trim: true, default: "" },
  customerPhone: { type: String, trim: true, default: "" },
  doctorName: { type: String, trim: true, default: "" },
  items: { type: [saleItemSchema], required: true },
  discountPercent: { type: Number, required: true },
  gross: whole,
  discount: whole,
  taxable: whole,
  gst: whole,
  roundOff: whole,
  total: whole,
  refunded: { ...whole, default: 0 },
  method: { type: String, enum: PAY_KEYS, required: true },
  userId: ref("User"),
  createdAt,
});
saleSchema.index({ pharmacyId: 1, number: 1 }, { unique: true });
saleSchema.index({ pharmacyId: 1, key: 1 }, { unique: true });
saleSchema.index({ pharmacyId: 1, createdAt: -1 });

export const Sale = defineModel("Sale", saleSchema);
