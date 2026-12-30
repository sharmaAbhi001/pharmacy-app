import { createHash, timingSafeEqual } from "node:crypto";
import type { z } from "zod";
import { allowLoginAttempt } from "@/server/auth/rate-limit";
import { prepareDatabase } from "@/server/db/models";
import { User } from "@/server/db/models/user";
import { UserError } from "@/server/errors";
import type { personSchema } from "./schemas";
import { createShopWithOwner } from "./service";

const MIN_CODE = 8;

export const isSetUp = async () => (await User.exists({ role: "OWNER" })) !== null;

export function hasSetupCode() {
  return (process.env.SETUP_CODE?.trim().length ?? 0) >= MIN_CODE;
}

const digest = (text: string) => createHash("sha256").update(text).digest();

// Creates the shop from the browser. The code from the hosting settings proves that
// this is the owner, because a new website can be opened by anyone who finds it.
export async function setUpShop(input: {
  code: string;
  shopName: string;
  owner: z.infer<typeof personSchema>;
  ip: string;
}): Promise<void> {
  if (!hasSetupCode()) throw new UserError("Add SETUP_CODE in the hosting settings first.");
  if (await isSetUp()) throw new UserError("This shop is already set up. Sign in instead.");
  await prepareDatabase();
  if (!(await allowLoginAttempt("first-setup", input.ip))) {
    throw new UserError("Too many attempts. Wait 15 minutes and try again.");
  }
  if (!timingSafeEqual(digest(input.code.trim()), digest(process.env.SETUP_CODE!.trim()))) {
    throw new UserError("This setup code is wrong.", "code");
  }
  await createShopWithOwner(input.shopName, input.owner);
}
