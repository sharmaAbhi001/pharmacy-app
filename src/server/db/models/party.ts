import { Schema } from "mongoose";
import { createdAt, defineModel, ref, whole } from "../define";

export const PARTY_KINDS = ["CUSTOMER", "SUPPLIER"] as const;
export type PartyKind = (typeof PARTY_KINDS)[number];

// A customer or a supplier. Balance is what is still due: from a customer
// to the shop, or from the shop to a supplier. Below zero means the reverse.
const partySchema = new Schema({
  pharmacyId: ref("Pharmacy"),
  kind: { type: String, enum: PARTY_KINDS, required: true },
  name: { type: String, required: true, trim: true },
  // The phone number for a customer, the name for a supplier.
  key: { type: String, required: true },
  phone: { type: String, trim: true, default: "" },
  balance: { ...whole, default: 0 },
  dueSince: Date,
  createdAt,
});
partySchema.index({ pharmacyId: 1, kind: 1, key: 1 }, { unique: true });

export const Party = defineModel("Party", partySchema);
