import { Types } from "mongoose";
import type { CurrentUser } from "@/server/auth/session-store";
import { UserError } from "./errors";

// Who is asking, and for which shop. Every service function takes this first.
export type Actor = Pick<CurrentUser, "id" | "name" | "role" | "pharmacyId">;

export function onlyOwner(actor: Actor) {
  if (actor.role !== "OWNER") throw new UserError("Only the owner can do this.");
}

export const oid = (id: string) => new Types.ObjectId(id);

export function parseId(id: string, what: string) {
  if (!/^[0-9a-f]{24}$/i.test(id)) throw new UserError(`${what} was not found.`);
  return oid(id);
}
