import type { PipelineStage } from "mongoose";
import { z } from "zod";
import { expiryNow } from "@/lib/dates";
import { CATEGORIES, GST_RATES, UNITS } from "@/lib/options";
import { findNames, type Found, type Name } from "@/lib/search";
import { oid, parseId, type Actor } from "@/server/actor";
import { Batch } from "@/server/db/models/batch";
import { Medicine } from "@/server/db/models/medicine";
import { isDuplicate, UserError } from "@/server/errors";

export const keyOf = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ");
export const searchTextOf = (m: { brand: string; salt: string; maker?: string; barcode?: string }) =>
  keyOf([m.brand, m.salt, m.maker, m.barcode].filter(Boolean).join(" "));
// Without this, a search for "." or "(" would be read as a pattern.
export const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// A shop has a few thousand names, so they are compared here and not in the database.
// That is what makes it possible to forgive a spelling mistake.
export async function allNames(pharmacyId: string, onlyListed = false): Promise<Name[]> {
  const rows = await Medicine.find({ pharmacyId, ...(onlyListed && { isListed: true }) }).select("brand salt searchText").lean();
  return rows.map((m) => ({ id: String(m._id), brand: m.brand, salt: m.salt, text: m.searchText }));
}

const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer.`);
const wholeNumber = (min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, "Enter a whole number.")
    .transform(Number)
    .refine((n) => n >= min && n <= max, `Enter a number from ${min} to ${max}.`);

export const medicineSchema = z.object({
  brand: text(100).min(1, "Enter the brand name."),
  salt: text(200).min(1, "Enter the salt or generic name."),
  maker: text(100),
  category: z.enum(CATEGORIES, "Choose a type."),
  unit: z.enum(UNITS, "Choose a unit."),
  unitsPerPack: wholeNumber(1, 10000),
  rack: text(20),
  barcode: text(60),
  gstRate: wholeNumber(0, 100).refine((n) => (GST_RATES as readonly number[]).includes(n), "Choose a GST rate."),
  reorderLevel: wholeNumber(0, 100000),
  needsPrescription: z.boolean(),
  isListed: z.boolean(),
});
export type MedicineDetails = z.infer<typeof medicineSchema>;

export type MedicineRow = MedicineDetails & {
  id: string;
  quantity: number; // units that can be sold today
  mrp: number | null; // of the batch that will be sold first
  ptr: number | null;
};

export const PAGE_SIZE = 50;

export type MedicineFilter = {
  q?: string;
  category?: string;
  show?: "all" | "available" | "low";
  onlyListed?: boolean;
  page?: number;
  ids?: string[];
  limit?: number;
  names?: Name[]; // to search in, when they are already at hand
};

// Adds the stock that can be sold today to each medicine. Expired batches do not count.
function withStock(): PipelineStage[] {
  return [
    {
      $lookup: {
        from: "batches",
        let: { medicine: "$_id", shop: "$pharmacyId" },
        pipeline: [
          {
            $match: {
              $expr: { $and: [{ $eq: ["$pharmacyId", "$$shop"] }, { $eq: ["$medicineId", "$$medicine"] }] },
              expiry: { $gte: expiryNow(new Date()) },
              quantity: { $gt: 0 },
            },
          },
          { $sort: { expiry: 1, _id: 1 } },
          { $group: { _id: null, quantity: { $sum: "$quantity" }, mrp: { $first: "$mrp" }, ptr: { $first: "$ptr" } } },
        ],
        as: "stock",
      },
    },
    { $set: { stock: { $first: "$stock" } } },
    { $set: { quantity: { $ifNull: ["$stock.quantity", 0] }, mrp: "$stock.mrp", ptr: "$stock.ptr" } },
  ];
}

export async function searchMedicines(actor: Pick<Actor, "pharmacyId">, filter: MedicineFilter) {
  const match: Record<string, unknown> = { pharmacyId: oid(actor.pharmacyId) };
  const q = (filter.q ?? "").trim();
  const found: Found | null = q ? findNames(q, filter.names ?? (await allNames(actor.pharmacyId, filter.onlyListed))) : null;
  if (filter.category) match.category = filter.category;
  if (filter.onlyListed) match.isListed = true;
  const ids = (found?.ids ?? filter.ids)?.map(oid);
  if (ids) match._id = { $in: ids };

  const byStock: PipelineStage[] = [];
  if (filter.show === "available") byStock.push({ $match: { quantity: { $gt: 0 } } });
  if (filter.show === "low") byStock.push({ $match: { $expr: { $lte: ["$quantity", "$reorderLevel"] } } });

  const limit = filter.limit ?? PAGE_SIZE;
  const page = Math.max(1, filter.page ?? 1);
  const cut: PipelineStage.FacetPipelineStage[] = [{ $skip: (page - 1) * limit }, { $limit: limit }];
  // Search results keep the order of the best match.
  const place: PipelineStage[] = found ? [{ $set: { place: { $indexOfArray: [ids, "$_id"] } } }] : [];
  const sort: PipelineStage = { $sort: found ? { place: 1 } : filter.show === "low" ? { quantity: 1, brandKey: 1 } : { brandKey: 1 } };

  // Stock is only needed for the page on screen, unless the filter itself needs it.
  const [result] = byStock.length
    ? await Medicine.aggregate([
        { $match: match },
        ...withStock(),
        ...byStock,
        ...place,
        sort,
        { $facet: { rows: cut, count: [{ $count: "n" }] } },
      ])
    : await Medicine.aggregate([
        { $match: match },
        ...place,
        sort,
        {
          $facet: {
            rows: [...cut, ...(withStock() as PipelineStage.FacetPipelineStage[])],
            count: [{ $count: "n" }],
          },
        },
      ]);
  const total: number = result.count[0]?.n ?? 0;
  return { rows: result.rows.map(toRow) as MedicineRow[], total, page, pages: Math.max(1, Math.ceil(total / limit)), how: found?.how ?? "exact", salt: found?.salt ?? "" };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- aggregation results have no type
function toRow(m: any): MedicineRow {
  return {
    id: String(m._id),
    brand: m.brand,
    salt: m.salt,
    maker: m.maker,
    category: m.category,
    unit: m.unit,
    unitsPerPack: m.unitsPerPack,
    rack: m.rack,
    barcode: m.barcode,
    gstRate: m.gstRate,
    reorderLevel: m.reorderLevel,
    needsPrescription: m.needsPrescription,
    isListed: m.isListed,
    quantity: m.quantity ?? 0,
    mrp: m.mrp ?? null,
    ptr: m.ptr ?? null,
  };
}

export async function getMedicine(actor: Actor, id: string): Promise<MedicineRow> {
  const { rows } = await searchMedicines(actor, { ids: [String(parseId(id, "This medicine"))] });
  if (!rows[0]) throw new UserError("This medicine was not found.");
  return rows[0];
}

export async function saveMedicine(actor: Actor, id: string | null, details: MedicineDetails): Promise<string> {
  const values = {
    ...details,
    brandKey: keyOf(details.brand),
    saltKey: keyOf(details.salt),
    searchText: searchTextOf(details),
  };
  try {
    if (!id) return String((await Medicine.create({ ...values, pharmacyId: actor.pharmacyId }))._id);

    const _id = parseId(id, "This medicine");
    const current = await Medicine.findOne({ _id, pharmacyId: actor.pharmacyId });
    if (!current) throw new UserError("This medicine was not found.");
    // Stock and prices are worked out from the pack size, so changing it
    // later would silently change both.
    if (
      current.unitsPerPack !== details.unitsPerPack &&
      (await Batch.exists({ pharmacyId: actor.pharmacyId, medicineId: _id }))
    ) {
      throw new UserError("The pack size cannot change after stock is added. Add it as a new medicine.", "unitsPerPack");
    }
    await current.set(values).save();
    return id;
  } catch (error) {
    if (isDuplicate(error)) {
      const field = String(error).includes("barcode") ? "barcode" : "brand";
      throw new UserError(
        field === "barcode" ? "Another medicine has this barcode." : "This medicine is already in your list.",
        field,
      );
    }
    throw error;
  }
}

// For the purchase form, where the name is picked from a list.
export async function medicineNames(actor: Actor) {
  const rows = await Medicine.find({ pharmacyId: actor.pharmacyId }).sort({ brandKey: 1 }).lean();
  return rows.map((m) => ({ brand: m.brand, salt: m.salt, unit: m.unit, unitsPerPack: m.unitsPerPack, gstRate: m.gstRate }));
}
