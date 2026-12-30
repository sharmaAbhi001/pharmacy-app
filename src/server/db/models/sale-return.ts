import { Schema } from "mongoose";
import { createdAt, defineModel, ref, whole } from "../define";

const returnItemSchema = new Schema(
  {
    saleItemId: ref("SaleItem"),
    medicineId: ref("Medicine"),
    batchId: ref("Batch"),
    brand: { type: String, required: true },
    batchNo: { type: String, required: true },
    qty: { ...whole, min: 1 },
    gstRate: whole,
    net: whole,
    taxable: whole,
    gst: whole,
    cost: whole,
  },
  { _id: false },
);

const saleReturnSchema = new Schema({
  pharmacyId: ref("Pharmacy"),
  saleId: { ...ref("Sale"), index: true },
  billNumber: whole,
  key: { type: String, required: true },
  items: { type: [returnItemSchema], required: true },
  roundOff: whole,
  refund: whole,
  method: { type: String, enum: ["CASH", "UPI", "CARD", "DUE"], required: true },
  restocked: { type: Boolean, required: true },
  reason: { type: String, required: true },
  userId: ref("User"),
  createdAt,
});
saleReturnSchema.index({ pharmacyId: 1, key: 1 }, { unique: true });
saleReturnSchema.index({ pharmacyId: 1, createdAt: -1 });

export const SaleReturn = defineModel("SaleReturn", saleReturnSchema);
