"use server";

import type { FormState } from "@/lib/form-state";
import { requireUser } from "@/server/auth/current-user";
import { fieldErrors } from "@/server/field-errors";
import { runAction, textValues } from "@/server/run-action";
import { saveShop, shopSchema } from "@/server/shop/service";

export async function changeShop(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = textValues(form);
  const input = shopSchema.safeParse(values);
  if (!input.success) return { status: "error", fieldErrors: fieldErrors(input.error), values };
  return runAction(async () => {
    await saveShop(user, input.data);
    return "Details saved. The website shows them now.";
  }, values);
}
