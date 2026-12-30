import { Schema } from "mongoose";
import { createdAt, defineModel, ref, whole } from "../define";

const batchSchema = new Schema({
  pharmacyId: ref("Pharmacy"),
  medicineId: ref("Medicine"),
  batchNo: { type: String, required: true, trim: true, uppercase: true },
  expiry: whole, // 202808 is August 2028
  quantity: { ...whole, min: 0 }, // in single units
  mrp: { ...whole, min: 1 }, // paise for one pack, GST included
  ptr: { ...whole, min: 0 }, // paise for one pack, as on the supplier's bill
  cost: { ...whole, min: 0 }, // average paise for one pack after free packs and discount
  createdAt,
});
batchSchema.index({ pharmacyId: 1, medicineId: 1, batchNo: 1 }, { unique: true });
batchSchema.index({ pharmacyId: 1, expiry: 1 });

export const Batch = defineModel("Batch", batchSchema);
