import mongoose, { type ClientSession, type Types } from "mongoose";
import { SETTLE_KEYS, SETTLE_METHODS, type SettleMethod } from "@/lib/options";
import { onlyOwner, parseId, type Actor } from "@/server/actor";
import { LedgerEntry, type EntryKind } from "@/server/db/models/ledger-entry";
import { Party, type PartyKind } from "@/server/db/models/party";
import { UserError } from "@/server/errors";

// Changes a balance and writes the reason in the same transaction.
export async function addToBalance(
  session: ClientSession,
  actor: Actor,
  partyId: Types.ObjectId,
  entry: { kind: EntryKind; amount: number; label: string; method?: string; refId?: Types.ObjectId },
) {
  if (entry.amount === 0) return;
  const before = await Party.findOneAndUpdate(
    { _id: partyId, pharmacyId: actor.pharmacyId },
    { $inc: { balance: entry.amount } },
    { session, returnDocument: "before" },
  ).lean();
  if (!before) throw new UserError("This account was not found.");
  const after = before.balance + entry.amount;
  if (before.balance <= 0 && after > 0) await Party.updateOne({ _id: partyId }, { dueSince: new Date() }, { session });
  if (before.balance > 0 && after <= 0) await Party.updateOne({ _id: partyId }, { $unset: { dueSince: 1 } }, { session });
  await LedgerEntry.create([{ ...entry, pharmacyId: actor.pharmacyId, partyId, userId: actor.id }], { session });
}

export async function findOrCreateParty(
  session: ClientSession,
  actor: Actor,
  kind: PartyKind,
  key: string,
  details: { name: string; phone?: string },
): Promise<Types.ObjectId> {
  const party = await Party.findOneAndUpdate(
    { pharmacyId: actor.pharmacyId, kind, key },
    { $setOnInsert: { name: details.name, phone: details.phone ?? "", balance: 0, createdAt: new Date() } },
    { session, upsert: true, returnDocument: "after" },
  ).lean();
  return party!._id;
}

export type PartyRow = { id: string; kind: PartyKind; name: string; phone: string; balance: number; since: Date | null };

export async function listDues(actor: Actor, kind: PartyKind) {
  const rows = await Party.find({ pharmacyId: actor.pharmacyId, kind, balance: { $ne: 0 } })
    .sort({ balance: -1 })
    .limit(500)
    .lean();
  const parties = rows.map(
    (p): PartyRow => ({
      id: String(p._id),
      kind: p.kind,
      name: p.name,
      phone: p.phone,
      balance: p.balance,
      since: p.dueSince ?? null,
    }),
  );
  return { parties, total: parties.reduce((sum, p) => sum + Math.max(0, p.balance), 0) };
}

export async function supplierNames(actor: Actor): Promise<string[]> {
  const rows = await Party.find({ pharmacyId: actor.pharmacyId, kind: "SUPPLIER" }).sort({ name: 1 }).lean();
  return rows.map((p) => p.name);
}

export async function getAccount(actor: Actor, id: string) {
  const party = await Party.findOne({ _id: parseId(id, "This account"), pharmacyId: actor.pharmacyId }).lean();
  if (!party) throw new UserError("This account was not found.");
  const entries = await LedgerEntry.find({ partyId: party._id }).sort({ createdAt: -1, _id: -1 }).limit(200).lean();
  return {
    id: String(party._id),
    kind: party.kind,
    name: party.name,
    phone: party.phone,
    balance: party.balance,
    entries: entries.map((e) => ({ id: String(e._id), at: e.createdAt, label: e.label, amount: e.amount })),
  };
}

export async function recordPayment(actor: Actor, id: string, amount: number, method: SettleMethod) {
  const _id = parseId(id, "This account");
  if (!SETTLE_KEYS.includes(method)) throw new UserError("Choose how it was paid.");
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new UserError("Enter an amount.", "amount");

  await mongoose.connection.transaction(async (session) => {
    const party = await Party.findOne({ _id, pharmacyId: actor.pharmacyId }).session(session).lean();
    if (!party) throw new UserError("This account was not found.");
    if (party.kind === "SUPPLIER") onlyOwner(actor);
    if (amount > party.balance) throw new UserError("This is more than the amount due.", "amount");
    await addToBalance(session, actor, _id, {
      kind: "PAYMENT",
      amount: -amount,
      method,
      label: `Payment, ${SETTLE_METHODS[method].toLowerCase()}`,
    });
  });
}
