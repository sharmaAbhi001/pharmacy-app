import { Schema } from "mongoose";
import { createdAt, defineModel, ref } from "../define";

const pharmacistSchema = new Schema({
  pharmacyId: { ...ref("Pharmacy"), index: true },
  name: { type: String, required: true, trim: true },
  regNumber: { type: String, required: true, trim: true },
  // The browser shrinks the photo to about 50 KB, so it fits in the document.
  photo: { type: Buffer, select: false },
  photoType: String,
  photoVersion: String,
  photoConsent: { type: Boolean, required: true, default: false },
  isShown: { type: Boolean, required: true, default: true },
  createdAt,
});

export const Pharmacist = defineModel("Pharmacist", pharmacistSchema);
