import { Schema } from "mongoose";
import { createdAt, defineModel, ref, whole } from "../define";

export const ENTRY_KINDS = ["SALE", "RETURN", "PURCHASE", "PURCHASE_CANCEL", "PAYMENT"] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];

// Every change in a balance. Only added, never edited. The sum equals Party.balance.
const ledgerEntrySchema = new Schema({
  pharmacyId: ref("Pharmacy"),
  partyId: ref("Party"),
  kind: { type: String, enum: ENTRY_KINDS, required: true },
  amount: whole, // positive adds to the due, negative reduces it
  method: String,
  label: { type: String, required: true },
  refId: Schema.Types.ObjectId,
  userId: ref("User"),
  createdAt,
});
ledgerEntrySchema.index({ partyId: 1, createdAt: -1 });

export const LedgerEntry = defineModel("LedgerEntry", ledgerEntrySchema);
