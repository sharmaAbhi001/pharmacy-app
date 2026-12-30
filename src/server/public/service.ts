import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connectDb } from "@/server/db/connect";
import { oid } from "@/server/actor";
import { Medicine } from "@/server/db/models/medicine";
import { Pharmacist } from "@/server/db/models/pharmacist";
import { Pharmacy } from "@/server/db/models/pharmacy";
import { Sale } from "@/server/db/models/sale";
import { allNames, searchMedicines, type MedicineFilter, type MedicineRow } from "@/server/medicines/service";
import { toDesign, type Design } from "@/server/shop/design";
import { toShop, type Shop } from "@/server/shop/service";
import { lastStockUpdate } from "@/server/stock/service";

// Only what visitors may see leaves this file. Purchase prices
// are left out unless the owner turned hospital prices on.

export const SITE_TAG = "site";

// Admin actions refresh the site at once with this tag. The one-minute limit
// covers changes that come from outside, such as a restored backup.
const siteCache = () => {
  cacheTag(SITE_TAG);
  cacheLife({ stale: 300, revalidate: 60, expire: 86400 });
};

export type PublicShop = Shop & {
  pharmacists: { id: string; name: string; regNumber: string; photo: string | null }[];
  updatedAt: string | null;
  design: Design;
};

// One installation serves one shop, so the first shop is the website's shop.
export async function getSite(): Promise<PublicShop | null> {
  "use cache";
  siteCache();
  await connectDb();
  const doc = await Pharmacy.findOne().sort({ _id: 1 }).lean();
  if (!doc) return null;
  const [pharmacists, updated] = await Promise.all([
    Pharmacist.find({ pharmacyId: doc._id, isShown: true }).sort({ name: 1 }).lean(),
    lastStockUpdate(String(doc._id)),
  ]);
  return {
    ...toShop(doc),
    pharmacists: pharmacists.map((p) => ({
      id: String(p._id),
      name: p.name,
      regNumber: p.regNumber,
      photo: p.photoConsent && p.photoVersion ? `/pharmacist-photo/${p._id}?v=${p.photoVersion}` : null,
    })),
    updatedAt: updated?.toISOString() ?? null,
    design: toDesign(doc),
  };
}

export type StockLevel = "available" | "few" | "out";
export type PublicMedicine = {
  id: string;
  brand: string;
  salt: string;
  maker: string;
  category: string;
  unit: string;
  unitsPerPack: number;
  needsPrescription: boolean;
  level: StockLevel;
  quantity: number | null;
  mrp: number | null;
  ptr: number | null;
};

function toPublic(m: MedicineRow, shop: Shop): PublicMedicine {
  return {
    id: m.id,
    brand: m.brand,
    salt: m.salt,
    maker: m.maker,
    category: m.category,
    unit: m.unit,
    unitsPerPack: m.unitsPerPack,
    needsPrescription: m.needsPrescription,
    level: m.quantity === 0 ? "out" : m.quantity <= m.reorderLevel ? "few" : "available",
    quantity: shop.showQuantity ? m.quantity : null,
    mrp: shop.showMrp || shop.showHospitalPrices ? m.mrp : null,
    ptr: shop.showHospitalPrices ? m.ptr : null,
  };
}

async function getNames(pharmacyId: string) {
  "use cache";
  siteCache();
  await connectDb();
  return allNames(pharmacyId, true);
}

export async function searchPublic(shop: Shop, filter: Pick<MedicineFilter, "q" | "category" | "show" | "page" | "limit">) {
  const names = filter.q?.trim() ? await getNames(shop.id) : undefined;
  await connectDb();
  const result = await searchMedicines({ pharmacyId: shop.id }, { ...filter, names, onlyListed: true });
  return { ...result, rows: result.rows.map((m) => toPublic(m, shop)) };
}

// The types of medicine this shop has, the largest first.
export async function getCategories(): Promise<{ name: string; count: number }[]> {
  "use cache";
  siteCache();
  const shop = await getSite();
  if (!shop) return [];
  await connectDb();
  const rows = await Medicine.aggregate<{ _id: string; count: number }>([
    { $match: { pharmacyId: oid(shop.id), isListed: true } },
    { $group: { _id: "$category", count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
    { $limit: 6 },
  ]);
  return rows.map((r) => ({ name: r._id, count: r.count }));
}

// What people bought most in the last 30 days. A new shop sees the start of its list.
export async function getPopular(): Promise<PublicMedicine[]> {
  "use cache";
  siteCache();
  const shop = await getSite();
  if (!shop) return [];
  await connectDb();
  const doc = await Pharmacy.findById(shop.id).lean();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const top = await Sale.aggregate<{ _id: unknown }>([
    { $match: { pharmacyId: doc!._id, createdAt: { $gte: since } } },
    { $unwind: "$items" },
    { $group: { _id: "$items.medicineId", bills: { $sum: 1 } } },
    { $sort: { bills: -1, _id: 1 } },
    { $limit: 20 },
  ]);
  const base = { onlyListed: true, limit: 8 };
  const ids = top.map((t) => String(t._id));
  const best = ids.length ? (await searchMedicines({ pharmacyId: shop.id }, { ...base, ids, limit: 20 })).rows : [];
  best.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  const rows = best.slice(0, 8);
  if (rows.length < 8) {
    const more = await searchMedicines({ pharmacyId: shop.id }, { ...base, show: "available", limit: 16 });
    rows.push(...more.rows.filter((m) => !rows.some((r) => r.id === m.id)).slice(0, 8 - rows.length));
  }
  return rows.map((m) => toPublic(m, shop));
}
