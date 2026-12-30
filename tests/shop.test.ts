import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { dayOf, monthOf } from "@/lib/dates";
import type { Actor } from "@/server/actor";
import { getSale, saveReturn, saveSale, searchToSell, daySummary, type SaleInput } from "@/server/billing/service";
import { Batch } from "@/server/db/models/batch";
import { Party } from "@/server/db/models/party";
import { Sale } from "@/server/db/models/sale";
import { listDues, recordPayment } from "@/server/dues/service";
import { saveMedicine, searchMedicines, getMedicine } from "@/server/medicines/service";
import { addShelfStock, cancelPurchase, PurchaseError, savePurchase, type PurchaseInput } from "@/server/purchases/service";
import { monthReport, prescriptionRegister, salesCsv, toCsv } from "@/server/reports/service";
import { imageType, savePharmacist, getPhoto, listPharmacists } from "@/server/shop/service";
import { getDesign, getSiteImage, saveDesign } from "@/server/shop/design";
import { checkImport, saveImport } from "@/server/stock/import";
import { adjustBatch, listBatches } from "@/server/stock/service";
import { addStock, batchOf, checkBooks, clearDb, medicineId, newShop, row, startDb, stopDb } from "./helpers";

let owner: Actor;
let staff: Actor;

beforeAll(() => startDb("shop_test"));
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  ({ owner, staff } = await newShop());
});

const sale = (items: SaleInput["items"], expectedTotal: number, more: Partial<SaleInput> = {}): SaleInput => ({
  key: randomUUID(), items, expectedTotal, discountPercent: 0, method: "CASH",
  customerName: "", customerPhone: "", doctorName: "", ...more,
});
const purchase = (more: Partial<PurchaseInput> = {}): PurchaseInput => ({
  supplier: "Awadh Pharma", billNo: "APD-1", billDate: dayOf(new Date()), method: "DUE",
  rows: [{ medicine: "dolo 650", batch: "DL2", expiry: "09/2090", packs: "10", free: "1", rate: "20.00", discount: "", mrp: "30.00" }],
  ...more,
});

describe("import", () => {
  it("adds, updates, and leaves other batches alone", async () => {
    await addStock(owner, {}, { batch: "DL2", quantity: "10" });
    const check = await checkImport(owner, [row({ quantity: "120" }), row({ batch: "DL9", quantity: "5" })]);
    expect(check.problems).toEqual([]);
    expect(check.changes).toEqual([
      { medicine: "Dolo 650", batch: "DL1", expiry: 209012, mrp: 3000, current: 150, next: 120 },
      { medicine: "Dolo 650", batch: "DL9", expiry: 209012, mrp: 3000, current: null, next: 5 },
    ]);
    expect(await saveImport(owner, [row({ quantity: "120" }), row({ batch: "DL9", quantity: "5" })])).toBe(2);
    expect((await batchOf(owner, "DL1")).quantity).toBe(120);
    expect((await batchOf(owner, "DL2")).quantity).toBe(10);
    expect(await checkBooks()).toEqual([]);
  });

  it("points to each wrong cell and saves nothing", async () => {
    const rows = [row({ quantity: "50 strips" }), row({ batch: "X", expiry: "" }), row({ batch: "DL1" }), row({ medicine: "New", salt: "", batch: "N", price: "" })];
    const { problems } = await checkImport(owner, rows);
    expect(problems.map((p) => `${p.row}:${p.field}`)).toEqual(["0:quantity", "1:expiry", "2:batch", "3:salt", "3:price"]);
    await expect(saveImport(owner, rows)).rejects.toThrow("need a fix");
    expect(await Batch.countDocuments()).toBe(0);
  });

  it("counts strips as tablets when the file counts strips", async () => {
    const { owner } = await newShop();
    const rows = [row({ quantity: "4" })];
    expect((await checkImport(owner, rows, true)).changes[0].next).toBe(60);
    await saveImport(owner, rows, true);
    expect((await batchOf(owner, "DL1")).quantity).toBe(60);
    expect((await checkImport(owner, rows, true)).same).toBe(1);
  });
  it("reads pack sizes the way suppliers print them", async () => {
    await addStock(owner, { medicine: "Betadine", batch: "BT", pack: "1", unit: "", category: "" });
    expect((await searchMedicines(owner, { q: "betadine" })).rows[0]).toMatchObject({ unit: "piece", category: "Other" });
    const good = await checkImport(owner, ["15", "15's", "10x15", "1*15 TAB"].map((pack, i) => row({ medicine: `M${i}`, pack })));
    expect(good.problems).toEqual([]);
    const bad = await checkImport(owner, [row({ pack: "100 ml" })]);
    expect(bad.problems.map((p) => p.field)).toEqual(["pack"]);
  });

  it("is only for the owner", async () => {
    await expect(saveImport(staff, [row({})])).rejects.toThrow("Only the owner");
  });

  it("handles a big file", async () => {
    const rows = Array.from({ length: 3000 }, (_, i) => row({ medicine: `Med ${i % 1500}`, batch: `B${i}` }));
    expect(await saveImport(owner, rows)).toBe(3000);
    const found = await searchMedicines(owner, { q: "med 149", show: "available" });
    // 149, then 1490 to 1499
    expect(found.rows[0].brand).toBe("Med 149");
    expect(found.total).toBe(11);
  });
});

describe("medicines", () => {
  it("does not let the pack size change once there is stock", async () => {
    await addStock(owner, {});
    const m = await getMedicine(owner, await medicineId(owner, "Dolo 650"));
    await expect(saveMedicine(owner, m.id, { ...m, unitsPerPack: 10 })).rejects.toThrow("pack size");
    await expect(saveMedicine(owner, null, m)).rejects.toThrow("already in your list");
  });
  it("treats search text as plain text", async () => {
    await addStock(owner, {});
    for (const q of [".*", "(", "$", "\\"]) expect((await searchMedicines(owner, { q })).total).toBe(0);
  });
});

describe("billing", () => {
  it("marks a similar name as a guess, so Enter does not add it", async () => {
    await addStock(owner, {});
    expect((await searchToSell(staff, "dolo"))[0].isGuess).toBe(false);
    expect((await searchToSell(staff, "paracitamol"))[0]).toMatchObject({ brand: "Dolo 650", isGuess: true });
    expect((await searchToSell(staff, "crocin"))[0]).toMatchObject({ brand: "Dolo 650", sameSalt: true });
  });

  it("takes stock from the batch and copies the price into the bill", async () => {
    await addStock(owner, {});
    const { id, number } = await saveSale(staff, sale([{ batchId: (await batchOf(owner, "DL1")).id, qty: 15 }], 3000));
    expect(number).toBe(1);
    expect((await batchOf(owner, "DL1")).quantity).toBe(135);
    expect(await getSale(staff, id)).toMatchObject({ total: 3000, taxable: 2857, gst: 143 });
    expect(await checkBooks()).toEqual([]);
  });

  it("never sells the same last strip at two counters", async () => {
    await addStock(owner, { quantity: "15" });
    const { id } = await batchOf(owner, "DL1");
    const tries = await Promise.allSettled(Array.from({ length: 8 }, () => saveSale(staff, sale([{ batchId: id, qty: 15 }], 3000))));
    expect(tries.filter((t) => t.status === "fulfilled")).toHaveLength(1);
    for (const t of tries) if (t.status === "rejected") expect(t.reason.message).toBe("Only 0 tablets of Dolo 650, batch DL1 left.");
    expect((await batchOf(owner, "DL1")).quantity).toBe(0);
    expect(await checkBooks()).toEqual([]);
  });

  it("gives every bill its own number when counters save together", async () => {
    await addStock(owner, {});
    const { id } = await batchOf(owner, "DL1");
    const bills = await Promise.all(Array.from({ length: 10 }, () => saveSale(staff, sale([{ batchId: id, qty: 15 }], 3000))));
    expect(bills.map((b) => b.number).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect((await batchOf(owner, "DL1")).quantity).toBe(0);
  });

  it("makes one bill when the same save is sent many times", async () => {
    await addStock(owner, {});
    const input = sale([{ batchId: (await batchOf(owner, "DL1")).id, qty: 15 }], 3000);
    const results = await Promise.all([1, 2, 3, 4].map(() => saveSale(staff, input)));
    expect(new Set(results.map((r) => r.id)).size).toBe(1);
    expect(await Sale.countDocuments()).toBe(1);
    expect((await batchOf(owner, "DL1")).quantity).toBe(135);
  });

  it("puts everything back when one medicine in the bill fails", async () => {
    await addStock(owner, {}, { batch: "DL2", quantity: "5" });
    const [a, b] = [await batchOf(owner, "DL1"), await batchOf(owner, "DL2")];
    await expect(saveSale(staff, sale([{ batchId: a.id, qty: 15 }, { batchId: b.id, qty: 6 }], 4200))).rejects.toThrow("Only 5 tablets");
    expect((await batchOf(owner, "DL1")).quantity).toBe(150);
    expect(await checkBooks()).toEqual([]);
  });

  it("refuses expired batches, wrong totals and a missing doctor", async () => {
    await addStock(owner, {}, { batch: "OLD", expiry: "01/2020" }, { medicine: "Pan 40", batch: "PN", prescription: "Yes" });
    const [ok, old, rx] = [await batchOf(owner, "DL1"), await batchOf(owner, "OLD"), await batchOf(owner, "PN")];
    await expect(saveSale(staff, sale([{ batchId: old.id, qty: 1 }], 200))).rejects.toThrow("expired in Jan 2020");
    await expect(saveSale(staff, sale([{ batchId: ok.id, qty: 15 }], 100))).rejects.toThrow("price changed");
    await expect(saveSale(staff, sale([{ batchId: rx.id, qty: 15 }], 3000))).rejects.toThrow("doctor");
    await expect(saveSale(staff, sale([{ batchId: ok.id, qty: 1.5 }], 300))).rejects.toThrow("whole number");
    expect(await checkBooks()).toEqual([]);
  });

  it("does not sell another shop's stock", async () => {
    await addStock(owner, {});
    const other = await newShop();
    await expect(saveSale(other.owner, sale([{ batchId: (await batchOf(owner, "DL1")).id, qty: 15 }], 3000))).rejects.toThrow("no longer in stock");
  });

  it("offers the batch that expires first, and the same salt when out of stock", async () => {
    await addStock(owner, { batch: "LATE" }, { batch: "SOON", expiry: "01/2090" }, { batch: "OLD", expiry: "01/2020" }, { medicine: "Calpol 650", batch: "CP" }, { medicine: "Zerodol", salt: "Aceclofenac", batch: "Z" });
    const [dolo, calpol, ...rest] = await searchToSell(staff, "dolo");
    expect(dolo.batches.map((b) => b.batchNo)).toEqual(["SOON", "LATE"]);
    expect(calpol).toMatchObject({ brand: "Calpol 650", sameSalt: true });
    expect(rest).toEqual([]);
  });
});

describe("returns and dues", () => {
  const due = { method: "DUE" as const, customerName: "Meena", customerPhone: "98765 43210" };

  it("refunds a bill in parts to exactly its total", async () => {
    await addStock(owner, { mrp: "31.37" });
    const { id } = await saveSale(staff, sale([{ batchId: (await batchOf(owner, "DL1")).id, qty: 14 }], 2600, { discountPercent: 10 }));
    const [line] = (await getSale(staff, id)).items;
    const back = (qty: number) => saveReturn(staff, { key: randomUUID(), saleId: id, items: [{ saleItemId: line.id, qty }], method: "CASH", restock: true, reason: "Not needed" });
    const refunds = [await back(3), await back(4), await back(7)].map((r) => r.refund);
    expect(refunds.reduce((a, b) => a + b)).toBe(2600);
    await expect(back(1)).rejects.toThrow("Only 0 tablets");
    expect((await batchOf(owner, "DL1")).quantity).toBe(150);
    expect(await checkBooks()).toEqual([]);
    expect(await monthReport(owner, monthOf(new Date()))).toMatchObject({ billed: 2600, refunded: 2600, salesBeforeGst: 0, cost: 0, profit: 0, roundOff: 0 });
  });

  it("does not return more than was sold when two counters try together", async () => {
    await addStock(owner, {});
    const { id } = await saveSale(staff, sale([{ batchId: (await batchOf(owner, "DL1")).id, qty: 15 }], 3000));
    const [line] = (await getSale(staff, id)).items;
    const tries = await Promise.allSettled([1, 2, 3].map(() => saveReturn(staff, { key: randomUUID(), saleId: id, items: [{ saleItemId: line.id, qty: 10 }], method: "CASH", restock: true, reason: "x" })));
    expect(tries.filter((t) => t.status === "fulfilled")).toHaveLength(1);
    expect(await checkBooks()).toEqual([]);
  });

  it("keeps a customer's due right through bills, payments and returns", async () => {
    await addStock(owner, {});
    const { id: batchId } = await batchOf(owner, "DL1");
    await expect(saveSale(staff, sale([{ batchId, qty: 15 }], 3000, { method: "DUE" }))).rejects.toThrow("name and phone");
    const first = await saveSale(staff, sale([{ batchId, qty: 15 }], 3000, due));
    await saveSale(staff, sale([{ batchId, qty: 30 }], 6000, due));
    const [meena] = (await listDues(staff, "CUSTOMER")).parties;
    expect(meena.balance).toBe(9000);

    await expect(recordPayment(staff, meena.id, 9001, "CASH")).rejects.toThrow("more than the amount due");
    // Two people settle the same due at once: only one can go through.
    const pays = await Promise.allSettled([recordPayment(staff, meena.id, 5000, "CASH"), recordPayment(staff, meena.id, 5000, "UPI")]);
    expect(pays.filter((p) => p.status === "fulfilled")).toHaveLength(1);

    // Cash is asked for, but an unpaid bill only reduces the due.
    const [line] = (await getSale(staff, first.id)).items;
    await saveReturn(staff, { key: randomUUID(), saleId: first.id, items: [{ saleItemId: line.id, qty: 15 }], method: "CASH", restock: false, reason: "Damaged" });
    expect((await Party.findOne().lean())!.balance).toBe(1000);
    expect((await batchOf(owner, "DL1")).quantity).toBe(105);
    expect(await checkBooks()).toEqual([]);
  });
});

const medicineCount = async () => (await searchMedicines(owner, {})).total;

describe("purchases", () => {
  it("adds free packs to stock, lowers the cost and adds to the supplier's due", async () => {
    await addStock(owner, {});
    const saved = await savePurchase(staff, purchase());
    expect(saved.packs).toBe(11);
    expect(await batchOf(owner, "DL2")).toMatchObject({ quantity: 165, cost: 1818, ptr: 2000 });
    expect((await listDues(owner, "SUPPLIER")).total).toBe(21000);
    await expect(savePurchase(staff, purchase())).rejects.toThrow("already saved");
    expect((await batchOf(owner, "DL2")).quantity).toBe(165);
    const [awadh] = (await listDues(owner, "SUPPLIER")).parties;
    await expect(recordPayment(staff, awadh.id, 100, "CASH")).rejects.toThrow("Only the owner");
    expect(await checkBooks()).toEqual([]);
  });

  it("points to wrong cells", async () => {
    await addStock(owner, {});
    const bad = { medicine: "Unknown", batch: "", expiry: "01/2020", packs: "0", free: "", rate: "40", discount: "", mrp: "30" };
    const error = await savePurchase(staff, purchase({ rows: [bad] })).catch((e) => e);
    expect(error).toBeInstanceOf(PurchaseError);
    expect(error.problems.map((p: { field: string }) => p.field)).toEqual(["salt", "pack", "batch", "expiry", "packs", "rate"]);
    expect(await medicineCount()).toBe(1);
  });

  it("adds a new medicine together with its stock", async () => {
    const line = { medicine: "Azithral  500", batch: "a1", expiry: "12/2090", packs: "4", free: "", rate: "85", discount: "", mrp: "119", salt: "Azithromycin 500 mg", pack: "5's", category: "Tablets", prescription: "Yes" };
    await savePurchase(staff, purchase({ rows: [line, { ...line, batch: "a2" }] }));
    const { rows } = await searchMedicines(owner, { q: "azithral" });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ brand: "Azithral 500", unit: "tablet", unitsPerPack: 5, quantity: 40, needsPrescription: true, mrp: 11900 });
    expect(await checkBooks()).toEqual([]);
  });

  it("adds stock that was already on the shelf, with no supplier", async () => {
    const line = { medicine: "Benadryl", batch: "b1", expiry: "12/2090", packs: "3", free: "", rate: "80", discount: "", mrp: "110", salt: "Diphenhydramine", pack: "1", category: "Syrups" };
    await expect(addShelfStock(staff, [line])).rejects.toThrow("Only the owner");
    expect(await addShelfStock(owner, [line])).toEqual({ packs: 3 });
    await addShelfStock(owner, [line]);
    expect((await searchMedicines(owner, { q: "benadryl" })).rows[0]).toMatchObject({ unit: "bottle", quantity: 6 });
    expect((await listDues(owner, "SUPPLIER")).total).toBe(0);
    await expect(addShelfStock(owner, [{ ...line, expiry: "11/2090" }])).rejects.toMatchObject({ problems: [{ field: "expiry", message: "This batch is saved with 12/2090" }] });
    expect(await checkBooks()).toEqual([]);
  });

  it("can be cancelled until its stock is sold", async () => {
    await addStock(owner, {});
    const first = await savePurchase(staff, purchase());
    await expect(cancelPurchase(staff, first.id)).rejects.toThrow("Only the owner");
    await cancelPurchase(owner, first.id);
    expect((await batchOf(owner, "DL2")).quantity).toBe(0);
    expect((await listDues(owner, "SUPPLIER")).total).toBe(0);
    const again = await savePurchase(staff, purchase());
    await saveSale(staff, sale([{ batchId: (await batchOf(owner, "DL2")).id, qty: 15 }], 3000));
    await expect(cancelPurchase(owner, again.id)).rejects.toThrow("already partly sold");
    expect(await checkBooks()).toEqual([]);
  });
});

describe("stock adjust", () => {
  it("needs the quantity that was on the screen", async () => {
    await addStock(owner, {});
    const { id } = await batchOf(owner, "DL1");
    await saveSale(staff, sale([{ batchId: id, qty: 15 }], 3000));
    const input = { batchId: id, quantity: 100, reason: "COUNT" as const, note: "" };
    await expect(adjustBatch(owner, { ...input, seen: 150 })).rejects.toThrow("changed while you were editing");
    await expect(adjustBatch(staff, { ...input, seen: 135 })).rejects.toThrow("Only the owner");
    await adjustBatch(owner, { ...input, seen: 135 });
    expect(await checkBooks()).toEqual([]);
  });
  it("sorts batches into expired and expiring", async () => {
    await addStock(owner, {}, { batch: "OLD", expiry: "01/2020" });
    expect((await listBatches(owner, { tab: "expired" })).rows.map((b) => b.batchNo)).toEqual(["OLD"]);
  });
});

describe("reports", () => {
  it("match the bills", async () => {
    await addStock(owner, { mrp: "31.37" }, { medicine: "Pan 40", batch: "PN", mrp: "155.55", prescription: "yes", gst: "5" }, { medicine: "Gum", batch: "G", gst: "18", mrp: "99.90", pack: "1", unit: "piece" });
    const [a, b, c] = [await batchOf(owner, "DL1"), await batchOf(owner, "PN"), await batchOf(owner, "G")];
    const totals = [4600, 10600];
    await saveSale(staff, sale([{ batchId: a.id, qty: 7 }, { batchId: b.id, qty: 3 }], totals[0], { doctorName: "=HYPERLINK(1)", customerName: "Arun" }));
    await saveSale(staff, sale([{ batchId: c.id, qty: 1 }, { batchId: a.id, qty: 3 }], totals[1], { method: "UPI" }));
    const month = monthOf(new Date());
    const report = await monthReport(owner, month);
    const billed = totals[0] + totals[1];
    expect(report.billed).toBe(billed);
    expect(report.saleRows.reduce((n, r) => n + r.total, 0) + report.roundOff).toBe(billed);
    expect((await daySummary(staff, dayOf(new Date()))).total).toBe(billed);

    const csv = (await salesCsv(owner, month)).split("\r\n").slice(1).map((l) => l.split(","));
    expect(Math.round(csv.reduce((n, l) => n + Number(l.at(-1)), 0) * 100)).toBe(billed);
    const parts = csv.reduce((n, l) => n + l.slice(6, 10).reduce((x, y) => x + Number(y), 0), 0);
    expect(Math.round(parts * 100)).toBe(billed);

    expect(await prescriptionRegister(owner, month)).toMatchObject([{ bill: 1, medicine: "Pan 40", qty: 3, patient: "Arun" }]);
    await expect(monthReport(staff, month)).rejects.toThrow("Only the owner");
  });
  it("does not let typed text run as an Excel formula", () => {
    expect(toCsv([["=1+1", 'a "b", c', -5]])).toBe('\uFEFF\'=1+1,"a ""b"", c",-5');
  });
});

describe("pharmacist photo", () => {
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  it("is public only with consent", async () => {
    const details = { name: "Rakesh", regNumber: "1", photoConsent: false, isShown: true };
    await savePharmacist(owner, null, details, jpg);
    const [p] = await listPharmacists(owner);
    expect(await getPhoto(p.id, false)).toBeNull();
    expect((await getPhoto(p.id, true, owner.pharmacyId))!.bytes).toEqual(jpg);
    await savePharmacist(owner, p.id, { ...details, photoConsent: true }, null);
    expect((await getPhoto(p.id, false))!.type).toBe("image/jpeg");
  });
  it("must be a real image", async () => {
    expect(imageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
});

describe("website design", () => {
  const png = Buffer.from("89504e470d0a1a0a0000000d", "hex");
  const details = { color: "#0b4f8a", accent: "#ffc145", notice: "Open on Sunday", noticeHi: "", heroTitle: "", heroTitleHi: "", heroText: "", heroTextHi: "" };
  it("belongs to one shop, and keeps a picture until it is removed", async () => {
    await expect(saveDesign(staff, details, {})).rejects.toThrow("Only the owner");
    await expect(saveDesign(owner, details, { logo: Buffer.from("<svg onload=alert(1)>") })).rejects.toThrow("JPG, PNG");
    await saveDesign(owner, details, { logo: png });
    await saveDesign(owner, { ...details, heroTitle: "Abhimedix" }, {});
    const design = await getDesign(owner);
    expect(design).toMatchObject({ color: "#0b4f8a", notice: "Open on Sunday", heroTitle: "Abhimedix", hero: null });
    expect(design.logo).toMatch(/^\/site-image\/logo\?v=/);
    expect(await getSiteImage(owner.pharmacyId, "logo")).toMatchObject({ type: "image/png" });
    expect(await getDesign((await newShop()).owner)).toMatchObject({ color: "#0a5c43", logo: null });
    await saveDesign(owner, details, { logo: null });
    expect((await getDesign(owner)).logo).toBeNull();
    expect(await getSiteImage(owner.pharmacyId, "logo")).toBeNull();
  });
});
