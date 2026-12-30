import { Schema } from "mongoose";
import { createdAt, defineModel, ref, whole } from "../define";

export const MOVEMENT_KINDS = ["PURCHASE", "PURCHASE_CANCEL", "SALE", "RETURN", "ADJUST", "IMPORT"] as const;
export type MovementKind = (typeof MOVEMENT_KINDS)[number];

// One line for every change in stock. Lines are only added, never edited,
// so the sum for a batch always equals the quantity on the batch.
const stockMovementSchema = new Schema({
  pharmacyId: ref("Pharmacy"),
  medicineId: ref("Medicine"),
  batchId: { ...ref("Batch"), index: true },
  change: whole,
  kind: { type: String, enum: MOVEMENT_KINDS, required: true },
  reason: String,
  note: String,
  value: whole, // cost in paise of the units that moved
  refId: Schema.Types.ObjectId,
  userId: ref("User"),
  createdAt,
});
stockMovementSchema.index({ pharmacyId: 1, createdAt: -1 });

export const StockMovement = defineModel("StockMovement", stockMovementSchema);
