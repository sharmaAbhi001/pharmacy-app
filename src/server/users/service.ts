import mongoose from "mongoose";
import type { z } from "zod";
import { onlyOwner, parseId, type Actor } from "@/server/actor";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { allowLoginAttempt, clearLoginAttempts } from "@/server/auth/rate-limit";
import { Pharmacy } from "@/server/db/models/pharmacy";
import { Session } from "@/server/db/models/session";
import { User } from "@/server/db/models/user";
import { isDuplicate, UserError } from "@/server/errors";
import type { personSchema } from "./schemas";

type Person = z.infer<typeof personSchema>;

// Used when the email does not exist, so both cases take the same time
// and nobody can find out which emails are registered.
let decoyHash: Promise<string> | undefined;

export async function checkLogin(email: string, password: string, ip: string): Promise<string> {
  if (!(await allowLoginAttempt(email, ip))) {
    throw new UserError("Too many attempts. Wait 15 minutes and try again.");
  }
  const user = await User.findOne({ email }).select("+passwordHash").lean();
  decoyHash ??= hashPassword("decoy");
  const matches = await verifyPassword(password, user?.passwordHash ?? (await decoyHash));
  if (!user || !matches || !user.isActive) {
    throw new UserError("Email or password is wrong.");
  }
  await clearLoginAttempts(email, ip);
  return String(user._id);
}

// Creates the shop and its owner together. If one fails, neither is saved.
export async function createShopWithOwner(shopName: string, owner: Person): Promise<void> {
  const passwordHash = await hashPassword(owner.password);
  await mongoose.connection.transaction(async (session) => {
    const [shop] = await Pharmacy.create([{ name: shopName }], { session });
    await User.create(
      [{ pharmacyId: shop._id, name: owner.name, email: owner.email, passwordHash, role: "OWNER" }],
      { session },
    );
  });
}

export type StaffRow = { id: string; name: string; email: string; isActive: boolean };

export async function listStaff(actor: Actor): Promise<StaffRow[]> {
  onlyOwner(actor);
  const rows = await User.find({ pharmacyId: actor.pharmacyId, role: "STAFF" })
    .sort({ isActive: -1, name: 1 })
    .lean();
  return rows.map((u) => ({ id: String(u._id), name: u.name, email: u.email, isActive: u.isActive }));
}

export async function addStaff(actor: Actor, person: Person): Promise<void> {
  onlyOwner(actor);
  try {
    await User.create({
      pharmacyId: actor.pharmacyId,
      name: person.name,
      email: person.email,
      passwordHash: await hashPassword(person.password),
      role: "STAFF",
    });
  } catch (error) {
    if (isDuplicate(error)) throw new UserError("This email is already in use.");
    throw error;
  }
}

// Matching on the shop and the STAFF role means an owner can never
// change another shop's people, or another owner.
function staffFilter(actor: Actor, staffId: string) {
  onlyOwner(actor);
  return { _id: parseId(staffId, "This staff member"), pharmacyId: actor.pharmacyId, role: "STAFF" as const };
}

export async function setStaffActive(actor: Actor, staffId: string, isActive: boolean) {
  const user = await User.findOneAndUpdate(staffFilter(actor, staffId), { isActive });
  if (!user) throw new UserError("This staff member was not found.");
  if (!isActive) await Session.deleteMany({ userId: user._id });
}

export async function resetStaffPassword(actor: Actor, staffId: string, password: string) {
  const filter = staffFilter(actor, staffId);
  const user = await User.findOneAndUpdate(filter, { passwordHash: await hashPassword(password) });
  if (!user) throw new UserError("This staff member was not found.");
  await Session.deleteMany({ userId: user._id });
}

export async function changeOwnPassword(actor: Actor, current: string, next: string) {
  const user = await User.findById(actor.id).select("+passwordHash");
  if (!user || !(await verifyPassword(current, user.passwordHash))) {
    throw new UserError("Your current password is wrong.");
  }
  user.passwordHash = await hashPassword(next);
  await user.save();
  // Signs out every device. The action then starts a new session on this one.
  await Session.deleteMany({ userId: user._id });
}
