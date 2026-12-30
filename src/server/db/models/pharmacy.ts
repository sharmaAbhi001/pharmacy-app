import { Schema } from "mongoose";
import { createdAt, defineModel } from "../define";

const text = { type: String, trim: true, default: "" };

const pharmacySchema = new Schema({
  name: { type: String, required: true, trim: true },
  licenceHolder: text,
  form20: text,
  form21: text,
  licenceValidTill: text, // "2029-08-14"
  gstin: text,
  address: text,
  city: text,
  pincode: text,
  phone: text,
  whatsapp: text,
  hoursWeek: text,
  hoursSunday: text,
  showMrp: { type: Boolean, default: true },
  showQuantity: { type: Boolean, default: false },
  showHospitalPrices: { type: Boolean, default: false },
  // How the website looks. See src/server/shop/design.ts
  color: text,
  accent: text,
  notice: text,
  noticeHi: text,
  heroTitle: text,
  heroTitleHi: text,
  heroText: text,
  heroTextHi: text,
  logoVersion: text,
  heroVersion: text,
  lastBillNumber: { type: Number, default: 0 },
  createdAt,
});

export const Pharmacy = defineModel("Pharmacy", pharmacySchema);
