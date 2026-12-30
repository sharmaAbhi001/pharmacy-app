import { Schema } from "mongoose";
import { createdAt, defineModel, ref, whole } from "../define";

// Proof of the weekly stock update: a file import, or a tap on "Stock is unchanged".
const stockCheckSchema = new Schema({
  pharmacyId: ref("Pharmacy"),
  source: { type: String, enum: ["IMPORT", "UNCHANGED"], required: true },
  itemsChanged: whole,
  userId: ref("User"),
  userName: { type: String, required: true },
  createdAt,
});
stockCheckSchema.index({ pharmacyId: 1, createdAt: -1 });

export const StockCheck = defineModel("StockCheck", stockCheckSchema);
