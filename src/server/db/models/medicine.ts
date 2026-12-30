import { Schema } from "mongoose";
import { createdAt, defineModel, ref, whole } from "../define";

const medicineSchema = new Schema({
  pharmacyId: ref("Pharmacy"),
  brand: { type: String, required: true, trim: true },
  brandKey: { type: String, required: true },
  salt: { type: String, required: true, trim: true },
  saltKey: { type: String, required: true },
  maker: { type: String, trim: true, default: "" },
  category: { type: String, required: true },
  unit: { type: String, required: true },
  unitsPerPack: { ...whole, min: 1 },
  rack: { type: String, trim: true, default: "" },
  barcode: { type: String, trim: true, default: "" },
  gstRate: { ...whole, min: 0 },
  reorderLevel: { ...whole, min: 0 },
  needsPrescription: { type: Boolean, required: true },
  isListed: { type: Boolean, required: true, default: true },
  searchText: { type: String, required: true },
  createdAt,
});
medicineSchema.index({ pharmacyId: 1, brandKey: 1 }, { unique: true });
medicineSchema.index({ pharmacyId: 1, saltKey: 1 });
medicineSchema.index(
  { pharmacyId: 1, barcode: 1 },
  { unique: true, partialFilterExpression: { barcode: { $gt: "" } } },
);

export const Medicine = defineModel("Medicine", medicineSchema);
