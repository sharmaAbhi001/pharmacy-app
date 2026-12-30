"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/lib/form-state";
import { connectDb } from "@/server/db/connect";
import { fieldErrors } from "@/server/field-errors";
import { runAction, textValues } from "@/server/run-action";
import { setUpShop } from "@/server/users/first-setup";
import { personSchema, shopNameSchema } from "@/server/users/schemas";

const setupSchema = personSchema.extend({
  code: z.string().min(1, "Enter the setup code.").max(200),
  shopName: shopNameSchema,
});

export async function createShop(_: FormState, form: FormData): Promise<FormState> {
  const values = textValues(form);
  // These two are never sent back to the page.
  delete values.code;
  delete values.password;
  const input = setupSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { status: "error", fieldErrors: fieldErrors(input.error), values };
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const { code, shopName, ...owner } = input.data;
  const result = await runAction(async () => {
    await connectDb();
    await setUpShop({ code, shopName, owner, ip });
  }, values);
  if (result.status === "error") return result;
  redirect("/admin/login");
}
