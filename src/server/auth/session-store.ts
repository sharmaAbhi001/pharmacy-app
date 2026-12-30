import { createHash, randomBytes } from "node:crypto";
import type { Types } from "mongoose";
import type { Role } from "@/lib/roles";
import { Pharmacy } from "@/server/db/models/pharmacy";
import { Session } from "@/server/db/models/session";
import { User } from "@/server/db/models/user";

// Longer than one full shop day, so nobody is signed out in the middle of a bill.
export const SESSION_HOURS = 16;

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  pharmacyId: string;
  pharmacyName: string;
};

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: Types.ObjectId | string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);
  await Session.create({ tokenHash: hashToken(token), userId, expiresAt });
  return { token, expiresAt };
}

export async function findUserBySession(token: string): Promise<CurrentUser | null> {
  // MongoDB removes expired sessions about once a minute, so the time is checked here too.
  const session = await Session.findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  }).lean();
  if (!session) return null;

  const user = await User.findOne({ _id: session.userId, isActive: true }).lean();
  if (!user) return null;
  const pharmacy = await Pharmacy.findById(user.pharmacyId).lean();
  if (!pharmacy) return null;

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    pharmacyId: String(user.pharmacyId),
    pharmacyName: pharmacy.name,
  };
}

export async function deleteSession(token: string): Promise<void> {
  await Session.deleteOne({ tokenHash: hashToken(token) });
}
