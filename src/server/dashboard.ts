import "server-only";
import { dayOf } from "@/lib/dates";
import type { Actor } from "./actor";
import { daySummary } from "./billing/service";
import { listDues } from "./dues/service";
import { searchMedicines } from "./medicines/service";
import { getShop, listPharmacists } from "./shop/service";
import { lastStockUpdate, listBatches, recentChecks } from "./stock/service";

const WEEK = 7 * 24 * 60 * 60 * 1000;

export async function getDashboard(actor: Actor) {
  const [shop, pharmacists, today, customers, low, expired, soon, updated, checks] = await Promise.all([
    getShop(actor),
    listPharmacists(actor),
    daySummary(actor, dayOf(new Date())),
    listDues(actor, "CUSTOMER"),
    searchMedicines(actor, { show: "low", limit: 6 }),
    listBatches(actor, { tab: "expired" }),
    listBatches(actor, { tab: "soon" }),
    lastStockUpdate(actor.pharmacyId),
    recentChecks(actor),
  ]);
  const shown = pharmacists.filter((p) => p.isShown);
  const nextUpdate = updated && new Date(updated.getTime() + WEEK);
  const isFresh = nextUpdate !== null && nextUpdate.getTime() > Date.now();
  const day = dayOf(new Date());
  // What the UP order asks a pharmacy's website to show.
  const required = [
    { name: "Drug licence", ok: Boolean(shop.form20 || shop.form21), href: "/admin/shop" },
    { name: "Licence holder", ok: Boolean(shop.licenceHolder), href: "/admin/shop" },
    { name: "Shop address", ok: Boolean(shop.address && shop.city), href: "/admin/shop" },
    { name: "Pharmacist details", ok: shown.length > 0, href: "/admin/pharmacists" },
    { name: "Pharmacist photo", ok: shown.length > 0 && shown.every((p) => p.photoVersion && p.photoConsent), href: "/admin/pharmacists" },
    { name: "Weekly stock", ok: isFresh, href: "/admin/import" },
  ];
  return {
    today,
    customersOwe: customers.total,
    low: low.rows,
    lowCount: low.total,
    expiring: [...expired.rows, ...soon.rows].slice(0, 6),
    updated,
    nextUpdate,
    isFresh,
    checks,
    required,
    licenceExpired: Boolean(shop.licenceValidTill && shop.licenceValidTill < day),
    licenceValidTill: shop.licenceValidTill,
  };
}
