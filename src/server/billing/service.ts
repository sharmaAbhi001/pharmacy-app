import mongoose from "mongoose";
import { calculateBill, roundToRupee, shareOf } from "@/lib/bill-math";
import { dayRange, expiryNow, formatExpiry } from "@/lib/dates";
import { PAY_KEYS, plural, type PayMethod } from "@/lib/options";
import { parseId, type Actor } from "@/server/actor";
import { Batch } from "@/server/db/models/batch";
import { Medicine } from "@/server/db/models/medicine";
import { Pharmacy } from "@/server/db/models/pharmacy";
import { Sale } from "@/server/db/models/sale";
import { SaleReturn } from "@/server/db/models/sale-return";
import { addToBalance, findOrCreateParty } from "@/server/dues/service";
import { isDuplicate, UserError } from "@/server/errors";
import { escapeRegex, keyOf } from "@/server/medicines/service";
import { costOf, recordMovements, takeFromBatch, type Movement } from "@/server/stock/service";

const MAX_ITEMS = 100;

export type SellableBatch = { id: string; batchNo: string; expiry: number; quantity: number; mrp: number };
export type SellableMedicine = {
  id: string;
  brand: string;
  salt: string;
  rack: string;
  unit: string;
  unitsPerPack: number;
  gstRate: number;
  needsPrescription: boolean;
  sameSalt: boolean; // not what was typed, but has the same salt
  exactBarcode: boolean;
  batches: SellableBatch[];
};

// Finds medicines by name, salt or barcode, and adds others with the same salt,
// so the counter can offer a substitute when something is out of stock.
export async function searchToSell(actor: Actor, q: string): Promise<SellableMedicine[]> {
  const words = keyOf(q).slice(0, 100).split(" ").filter(Boolean);
  if (!words.length) return [];
  const pharmacyId = actor.pharmacyId;
  const hits = await Medicine.find({
    pharmacyId,
    $and: words.map((word) => ({ searchText: { $regex: escapeRegex(word) } })),
  })
    .sort({ brandKey: 1 })
    .limit(60)
    .lean();
  // A name that starts with the typed text is almost always the one that is wanted.
  const first = words.join(" ");
  hits.sort((a, b) => Number(b.brandKey.startsWith(first)) - Number(a.brandKey.startsWith(first)));
  const top = hits.slice(0, 12);
  const others = await Medicine.find({
    pharmacyId,
    saltKey: { $in: top.map((m) => m.saltKey) },
    _id: { $nin: top.map((m) => m._id) },
  })
    .limit(12)
    .lean();

  const medicines = [...top, ...others];
  const batches = await Batch.find({
    pharmacyId,
    medicineId: { $in: medicines.map((m) => m._id) },
    quantity: { $gt: 0 },
    expiry: { $gte: expiryNow(new Date()) },
  })
    .sort({ expiry: 1, _id: 1 }) // the batch that expires first is sold first
    .lean();

  return medicines.map((m) => ({
    id: String(m._id),
    brand: m.brand,
    salt: m.salt,
    rack: m.rack,
    unit: m.unit,
    unitsPerPack: m.unitsPerPack,
    gstRate: m.gstRate,
    needsPrescription: m.needsPrescription,
    sameSalt: !top.includes(m),
    exactBarcode: m.barcode !== "" && m.barcode === q.trim(),
    batches: batches
      .filter((b) => b.medicineId.equals(m._id))
      .map((b) => ({ id: String(b._id), batchNo: b.batchNo, expiry: b.expiry, quantity: b.quantity, mrp: b.mrp })),
  }));
}

export type SaleInput = {
  key: string;
  items: { batchId: string; qty: number }[];
  discountPercent: number;
  method: PayMethod;
  customerName: string;
  customerPhone: string;
  doctorName: string;
  expectedTotal: number;
};

export async function saveSale(actor: Actor, input: SaleInput): Promise<{ id: string; number: number }> {
  if (!/^[\w-]{10,64}$/.test(input.key)) throw new UserError("Reload the page and try again.");
  if (!input.items.length) throw new UserError("Add a medicine first.");
  if (input.items.length > MAX_ITEMS) throw new UserError(`One bill can have ${MAX_ITEMS} medicines.`);
  if (input.items.some((i) => !Number.isSafeInteger(i.qty) || i.qty < 1 || i.qty > 1_000_000)) {
    throw new UserError("Each quantity must be a whole number, 1 or more.");
  }
  if (new Set(input.items.map((i) => i.batchId)).size !== input.items.length) {
    throw new UserError("The same batch is in the bill twice.");
  }
  if (!(input.discountPercent >= 0 && input.discountPercent <= 100)) throw new UserError("Discount must be from 0 to 100.");
  if (!PAY_KEYS.includes(input.method)) throw new UserError("Choose a payment.");
  const customerName = input.customerName.trim().slice(0, 80);
  const customerPhone = input.customerPhone.replace(/[\s-]/g, "").replace(/^(\+91|0)/, "");
  const doctorName = input.doctorName.trim().slice(0, 80);
  if (customerPhone && !/^\d{10}$/.test(customerPhone)) throw new UserError("Enter a 10-digit phone number.");
  if (input.method === "DUE" && (!customerName || !customerPhone)) {
    throw new UserError("Enter the customer’s name and phone number to pay later.");
  }
  const wanted = input.items.map((i) => ({ batchId: parseId(i.batchId, "A batch"), qty: i.qty }));

  const findSaved = async () => {
    const sale = await Sale.findOne({ pharmacyId: actor.pharmacyId, key: input.key }).select("number").lean();
    return sale && { id: String(sale._id), number: sale.number };
  };
  // The first try may have been saved although its reply never reached the counter.
  const earlier = await findSaved();
  if (earlier) return earlier;

  const saleId = new mongoose.Types.ObjectId();
  let number = 0;
  try {
    // Everything in here is saved together, or not at all.
    await mongoose.connection.transaction(async (session) => {
      const lines = [];
      for (const item of wanted) {
        const batch = await takeFromBatch(session, actor, item.batchId, item.qty);
        if (!batch) {
          const now = await Batch.findOne({ _id: item.batchId, pharmacyId: actor.pharmacyId }).session(session).lean();
          const medicine = now && (await Medicine.findById(now.medicineId).session(session).lean());
          if (!now || !medicine) throw new UserError("A medicine in this bill is no longer in stock.");
          if (now.expiry < expiryNow(new Date())) {
            throw new UserError(`${medicine.brand}, batch ${now.batchNo} expired in ${formatExpiry(now.expiry)}.`);
          }
          throw new UserError(`Only ${plural(now.quantity, medicine.unit)} of ${medicine.brand}, batch ${now.batchNo} left.`);
        }
        const medicine = await Medicine.findOne({ _id: batch.medicineId, pharmacyId: actor.pharmacyId }).session(session).lean();
        lines.push({ batch, medicine: medicine!, qty: item.qty });
      }

      if (lines.some((l) => l.medicine.needsPrescription) && !doctorName) {
        throw new UserError("Enter the doctor’s name. This bill has a prescription medicine.");
      }
      const bill = calculateBill(
        lines.map((l) => ({ mrp: l.batch.mrp, unitsPerPack: l.medicine.unitsPerPack, qty: l.qty, gstRate: l.medicine.gstRate })),
        input.discountPercent,
      );
      if (bill.total !== input.expectedTotal) {
        throw new UserError("A price changed while you were billing. Remove the medicines and add them again.");
      }

      const customerId = customerPhone
        ? await findOrCreateParty(session, actor, "CUSTOMER", customerPhone, {
            name: customerName || customerPhone,
            phone: customerPhone,
          })
        : undefined;
      const shop = await Pharmacy.findByIdAndUpdate(
        actor.pharmacyId,
        { $inc: { lastBillNumber: 1 } },
        { session, returnDocument: "after" },
      ).lean();
      number = shop!.lastBillNumber!;

      const items = lines.map(({ batch, medicine, qty }, index) => ({
        medicineId: medicine._id,
        batchId: batch._id,
        brand: medicine.brand,
        salt: medicine.salt,
        batchNo: batch.batchNo,
        expiry: batch.expiry,
        unit: medicine.unit,
        unitsPerPack: medicine.unitsPerPack,
        needsPrescription: medicine.needsPrescription,
        qty,
        returnedQty: 0,
        mrp: batch.mrp,
        gstRate: medicine.gstRate,
        ...bill.items[index],
        cost: costOf(batch, medicine.unitsPerPack, qty),
      }));
      await Sale.create(
        [
          {
            _id: saleId,
            pharmacyId: actor.pharmacyId,
            number,
            key: input.key,
            customerId,
            customerName,
            customerPhone,
            doctorName,
            items,
            discountPercent: input.discountPercent,
            gross: bill.gross,
            discount: bill.discount,
            taxable: bill.taxable,
            gst: bill.gst,
            roundOff: bill.roundOff,
            total: bill.total,
            method: input.method,
            userId: actor.id,
          },
        ],
        { session },
      );
      await recordMovements(
        session,
        actor,
        items.map((i): Movement => ({
          medicineId: i.medicineId,
          batchId: i.batchId,
          change: -i.qty,
          value: -i.cost,
          kind: "SALE",
          refId: saleId,
        })),
      );
      if (input.method === "DUE") {
        await addToBalance(session, actor, customerId!, {
          kind: "SALE",
          amount: bill.total,
          label: `Bill ${number}`,
          refId: saleId,
        });
      }
    });
  } catch (error) {
    if (!isDuplicate(error)) throw error;
    const saved = await findSaved();
    if (!saved) throw new UserError("Another counter saved at the same moment. Try again.");
    return saved;
  }
  return { id: String(saleId), number };
}

// ---- Looking at bills

export async function listSales(actor: Actor, filter: { day: string; q: string; page: number }) {
  const { start, end } = dayRange(filter.day);
  const size = 50;
  const q = filter.q.trim().slice(0, 80);
  // A search looks at every day. Without one, the list shows the chosen day.
  const match = q
    ? {
        pharmacyId: actor.pharmacyId,
        $or: [
          ...(/^\d{1,9}$/.test(q) ? [{ number: Number(q) }] : []),
          { customerName: { $regex: escapeRegex(q), $options: "i" } },
          { customerPhone: q },
        ],
      }
    : { pharmacyId: actor.pharmacyId, createdAt: { $gte: start, $lt: end } };
  const [rows, count] = await Promise.all([
    Sale.find(match).sort({ number: -1 }).skip((filter.page - 1) * size).limit(size).lean(),
    Sale.countDocuments(match),
  ]);
  return {
    rows: rows.map((s) => ({
      id: String(s._id),
      number: s.number,
      at: s.createdAt,
      customer: s.customerName || "Walk-in customer",
      method: s.method,
      total: s.total,
      refunded: s.refunded,
    })),
    page: filter.page,
    pages: Math.max(1, Math.ceil(count / size)),
  };
}

export async function daySummary(actor: Actor, day: string) {
  const { start, end } = dayRange(day);
  const match = { pharmacyId: new mongoose.Types.ObjectId(actor.pharmacyId), createdAt: { $gte: start, $lt: end } };
  const [sales, returns] = await Promise.all([
    Sale.aggregate<{ _id: PayMethod; total: number; count: number }>([
      { $match: match },
      { $group: { _id: "$method", total: { $sum: "$total" }, count: { $sum: 1 } } },
    ]),
    SaleReturn.aggregate<{ total: number }>([
      { $match: match },
      { $group: { _id: null, total: { $sum: "$refund" } } },
    ]),
  ]);
  return {
    count: sales.reduce((n, s) => n + s.count, 0),
    total: sales.reduce((n, s) => n + s.total, 0),
    refunds: returns[0]?.total ?? 0,
    byMethod: PAY_KEYS.map((method) => ({ method, total: sales.find((s) => s._id === method)?.total ?? 0 })).filter(
      (m) => m.total > 0,
    ),
  };
}

export async function getSale(actor: Actor, id: string) {
  const s = await Sale.findOne({ _id: parseId(id, "This bill"), pharmacyId: actor.pharmacyId }).lean();
  if (!s) throw new UserError("This bill was not found.");
  const returns = await SaleReturn.find({ saleId: s._id }).sort({ createdAt: 1 }).lean();
  return {
    id: String(s._id),
    number: s.number,
    at: s.createdAt,
    customerName: s.customerName ?? "",
    customerPhone: s.customerPhone ?? "",
    doctorName: s.doctorName ?? "",
    hasAccount: Boolean(s.customerId),
    method: s.method,
    discountPercent: s.discountPercent,
    gross: s.gross,
    discount: s.discount,
    taxable: s.taxable,
    gst: s.gst,
    roundOff: s.roundOff,
    total: s.total,
    refunded: s.refunded,
    items: s.items.map((i) => ({
      id: String(i._id),
      brand: i.brand,
      batchNo: i.batchNo,
      expiry: i.expiry,
      unit: i.unit,
      qty: i.qty,
      returnedQty: i.returnedQty,
      gstRate: i.gstRate,
      gross: i.gross,
      net: i.net,
      taxable: i.taxable,
      gst: i.gst,
    })),
    returns: returns.map((r) => ({
      id: String(r._id),
      at: r.createdAt,
      refund: r.refund,
      reason: r.reason,
      restocked: r.restocked,
      items: r.items.map((i) => ({ brand: i.brand, qty: i.qty })),
    })),
  };
}
export type SaleDetails = Awaited<ReturnType<typeof getSale>>;

// ---- Returns

export type ReturnInput = {
  key: string;
  saleId: string;
  items: { saleItemId: string; qty: number }[];
  method: PayMethod;
  restock: boolean;
  reason: string;
};

export async function saveReturn(actor: Actor, input: ReturnInput): Promise<{ refund: number }> {
  if (!/^[\w-]{10,64}$/.test(input.key)) throw new UserError("Reload the page and try again.");
  const saleId = parseId(input.saleId, "This bill");
  const wanted = new Map<string, number>();
  for (const item of input.items) {
    if (!Number.isSafeInteger(item.qty) || item.qty < 0) throw new UserError("Each quantity must be a whole number.");
    if (item.qty) wanted.set(item.saleItemId, item.qty);
  }
  if (!wanted.size) throw new UserError("Enter how many are being returned.");
  const reason = input.reason.trim().slice(0, 100);
  if (!reason) throw new UserError("Choose a reason.");

  const findSaved = () => SaleReturn.findOne({ pharmacyId: actor.pharmacyId, key: input.key }).lean();
  const earlier = await findSaved();
  if (earlier) return { refund: earlier.refund };

  let refund = 0;
  try {
    await mongoose.connection.transaction(async (session) => {
      const sale = await Sale.findOne({ _id: saleId, pharmacyId: actor.pharmacyId }).session(session);
      if (!sale) throw new UserError("This bill was not found.");
      // Money for an unpaid bill was never received, so it can only reduce the due.
      const method = sale.method === "DUE" ? "DUE" : input.method;
      if (!PAY_KEYS.includes(method)) throw new UserError("Choose how to refund.");
      if (method === "DUE" && !sale.customerId) throw new UserError("This bill has no customer account. Choose another refund.");

      const items = [];
      for (const [itemId, qty] of wanted) {
        const line = sale.items.find((i) => String(i._id) === itemId);
        if (!line) throw new UserError("This medicine is not in the bill.");
        const from = line.returnedQty;
        const to = from + qty;
        if (to > line.qty) throw new UserError(`Only ${plural(line.qty - from, line.unit)} of ${line.brand} can be returned.`);
        const net = shareOf(line.net, line.qty, from, to);
        const taxable = shareOf(line.taxable, line.qty, from, to);
        items.push({
          saleItemId: line._id,
          medicineId: line.medicineId,
          batchId: line.batchId,
          brand: line.brand,
          batchNo: line.batchNo,
          qty,
          gstRate: line.gstRate,
          net,
          taxable,
          gst: net - taxable,
          cost: shareOf(line.cost, line.qty, from, to),
        });
        line.returnedQty = to;
      }

      const net = items.reduce((sum, i) => sum + i.net, 0);
      const left = sale.total - sale.refunded;
      const isAll = sale.items.every((i) => i.returnedQty === i.qty);
      // The last return gives back exactly what is left, so refunds always add up to the bill.
      refund = isAll ? left : Math.min(roundToRupee(net), left);
      sale.refunded += refund;
      await sale.save({ session });

      const [saved] = await SaleReturn.create(
        [
          {
            pharmacyId: actor.pharmacyId,
            saleId,
            billNumber: sale.number,
            key: input.key,
            items,
            roundOff: refund - net,
            refund,
            method,
            restocked: input.restock,
            reason,
            userId: actor.id,
          },
        ],
        { session },
      );
      if (input.restock) {
        for (const item of items) {
          await Batch.updateOne({ _id: item.batchId, pharmacyId: actor.pharmacyId }, { $inc: { quantity: item.qty } }, { session });
        }
        await recordMovements(
          session,
          actor,
          items.map((i): Movement => ({
            medicineId: i.medicineId,
            batchId: i.batchId,
            change: i.qty,
            value: i.cost,
            kind: "RETURN",
            refId: saved._id,
          })),
        );
      }
      if (method === "DUE") {
        await addToBalance(session, actor, sale.customerId!, {
          kind: "RETURN",
          amount: -refund,
          label: `Return from bill ${sale.number}`,
          refId: saved._id,
        });
      }
    });
  } catch (error) {
    if (!isDuplicate(error)) throw error;
    const saved = await findSaved();
    if (!saved) throw error;
    return { refund: saved.refund };
  }
  return { refund };
}
