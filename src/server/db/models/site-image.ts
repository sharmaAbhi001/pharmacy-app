import { Schema } from "mongoose";
import { defineModel, ref } from "../define";

export const IMAGE_KINDS = ["logo", "hero"] as const;
export type ImageKind = (typeof IMAGE_KINDS)[number];

// The shop's own logo and banner picture. Each shop has at most one of each.
const siteImageSchema = new Schema({
  pharmacyId: ref("Pharmacy"),
  kind: { type: String, enum: IMAGE_KINDS, required: true },
  data: { type: Buffer, required: true },
  type: { type: String, required: true },
});
siteImageSchema.index({ pharmacyId: 1, kind: 1 }, { unique: true });

export const SiteImage = defineModel("SiteImage", siteImageSchema);
