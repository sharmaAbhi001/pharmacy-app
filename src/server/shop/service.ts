import { z } from "zod";
import { isDay } from "@/lib/dates";
import { onlyOwner, parseId, type Actor } from "@/server/actor";
import { Pharmacist } from "@/server/db/models/pharmacist";
import { Pharmacy } from "@/server/db/models/pharmacy";
import { UserError } from "@/server/errors";

const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer.`);
const phone = z
  .string()
  .transform((v) => v.replace(/[\s-]/g, "").replace(/^(\+91|0)/, ""))
  .refine((v) => v === "" || /^\d{10}$/.test(v), "Enter a 10-digit number.");

export const shopSchema = z.object({
  name: text(120).min(1, "Enter the pharmacy name."),
  licenceHolder: text(120),
  form20: text(60),
  form21: text(60),
  licenceValidTill: z.string().refine((v) => v === "" || isDay(v), "Enter a valid date."),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || /^\d{2}[A-Z0-9]{13}$/.test(v), "A GSTIN has 15 letters and numbers."),
  address: text(200),
  city: text(60),
  pincode: z.string().trim().refine((v) => v === "" || /^\d{6}$/.test(v), "Enter a 6-digit PIN code."),
  phone,
  whatsapp: phone,
  hoursWeek: text(60),
  hoursSunday: text(60),
});
export type ShopDetails = z.infer<typeof shopSchema>;

export type Shop = ShopDetails & {
  id: string;
  showMrp: boolean;
  showQuantity: boolean;
  showHospitalPrices: boolean;
};

// Shops made in Phase 1 do not have the newer fields yet, so each one has a default here.
export function toShop(doc: Partial<Shop> & { _id: unknown; name: string }): Shop {
  const get = (key: keyof ShopDetails) => doc[key] ?? "";
  return {
    id: String(doc._id),
    name: doc.name,
    licenceHolder: get("licenceHolder"),
    form20: get("form20"),
    form21: get("form21"),
    licenceValidTill: get("licenceValidTill"),
    gstin: get("gstin"),
    address: get("address"),
    city: get("city"),
    pincode: get("pincode"),
    phone: get("phone"),
    whatsapp: get("whatsapp"),
    hoursWeek: get("hoursWeek"),
    hoursSunday: get("hoursSunday"),
    showMrp: doc.showMrp ?? true,
    showQuantity: doc.showQuantity ?? false,
    showHospitalPrices: doc.showHospitalPrices ?? false,
  };
}

export async function getShop(actor: Pick<Actor, "pharmacyId">): Promise<Shop> {
  const doc = await Pharmacy.findById(actor.pharmacyId).lean();
  if (!doc) throw new UserError("The shop was not found.");
  return toShop(doc);
}

export async function saveShop(actor: Actor, details: ShopDetails) {
  onlyOwner(actor);
  await Pharmacy.updateOne({ _id: actor.pharmacyId }, details);
}

export async function saveWebsiteSettings(
  actor: Actor,
  settings: Pick<Shop, "showMrp" | "showQuantity" | "showHospitalPrices">,
) {
  onlyOwner(actor);
  await Pharmacy.updateOne({ _id: actor.pharmacyId }, settings);
}

// ---- Pharmacists

const MAX_PHOTO_BYTES = 300 * 1024;

export const pharmacistSchema = z.object({
  name: text(80).min(1, "Enter the full name."),
  regNumber: text(60).min(1, "Enter the registration number."),
  photoConsent: z.boolean(),
  isShown: z.boolean(),
});

export type PharmacistRow = {
  id: string;
  name: string;
  regNumber: string;
  photoConsent: boolean;
  isShown: boolean;
  photoVersion: string | null;
};

export async function listPharmacists(actor: Pick<Actor, "pharmacyId">): Promise<PharmacistRow[]> {
  const rows = await Pharmacist.find({ pharmacyId: actor.pharmacyId }).sort({ isShown: -1, name: 1 }).lean();
  return rows.map((p) => ({
    id: String(p._id),
    name: p.name,
    regNumber: p.regNumber,
    photoConsent: p.photoConsent,
    isShown: p.isShown,
    photoVersion: p.photoVersion ?? null,
  }));
}

// Looks at the first bytes of the file. The name and type sent by a browser can be faked.
export function imageType(bytes: Uint8Array): string | null {
  const hex = Buffer.from(bytes.subarray(0, 12)).toString("hex");
  if (hex.startsWith("ffd8ff")) return "image/jpeg";
  if (hex.startsWith("89504e470d0a1a0a")) return "image/png";
  if (hex.startsWith("52494646") && hex.slice(16, 24) === "57454250") return "image/webp";
  return null;
}

export async function savePharmacist(
  actor: Actor,
  id: string | null,
  details: z.infer<typeof pharmacistSchema>,
  photo: Uint8Array | null,
) {
  onlyOwner(actor);
  const update: Record<string, unknown> = { ...details };
  if (photo) {
    const type = imageType(photo);
    if (!type) throw new UserError("Choose a JPG, PNG or WebP photo.", "photo");
    if (photo.byteLength > MAX_PHOTO_BYTES) throw new UserError("This photo is too large.", "photo");
    Object.assign(update, { photo: Buffer.from(photo), photoType: type, photoVersion: Date.now().toString(36) });
  }
  if (!id) {
    await Pharmacist.create({ ...update, pharmacyId: actor.pharmacyId });
    return;
  }
  const filter = { _id: parseId(id, "This pharmacist"), pharmacyId: actor.pharmacyId };
  const saved = await Pharmacist.updateOne(filter, { $set: update });
  if (!saved.matchedCount) throw new UserError("This pharmacist was not found.");
}

export async function deletePharmacist(actor: Actor, id: string) {
  onlyOwner(actor);
  await Pharmacist.deleteOne({ _id: parseId(id, "This pharmacist"), pharmacyId: actor.pharmacyId });
}

// A visitor only gets a photo when the pharmacist agreed and is shown on the website.
export async function getPhoto(id: string, isAdmin: boolean, pharmacyId?: string) {
  const filter = isAdmin
    ? { _id: parseId(id, "This photo"), pharmacyId }
    : { _id: parseId(id, "This photo"), isShown: true, photoConsent: true };
  const doc = await Pharmacist.findOne(filter).select("+photo").lean();
  if (!doc?.photo || !doc.photoType) return null;
  // lean() gives the MongoDB Binary type instead of a Buffer.
  const raw = doc.photo as unknown as Buffer | { buffer: Uint8Array };
  const bytes = Buffer.isBuffer(raw) ? raw : raw.buffer;
  return { bytes: new Uint8Array(bytes), type: doc.photoType };
}
