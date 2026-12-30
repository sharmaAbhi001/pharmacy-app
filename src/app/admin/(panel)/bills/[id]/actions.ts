"use server";

import { randomUUID } from "node:crypto";
import type { FormState } from "@/lib/form-state";
import type { PayMethod } from "@/lib/options";
import { requireUser } from "@/server/auth/current-user";
import { saveReturn } from "@/server/billing/service";
import { UserError } from "@/server/errors";
import { runAction, textValues } from "@/server/run-action";

export async function returnItems(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = textValues(form);
  return runAction(async () => {
    const items = Object.entries(values)
      .filter(([name, value]) => name.startsWith("qty-") && value.trim())
      .map(([name, value]) => {
        if (!/^\d{1,7}$/.test(value.trim())) throw new UserError("Each quantity must be a whole number.");
        return { saleItemId: name.slice(4), qty: Number(value) };
      });
    await saveReturn(user, {
      key: values.key || randomUUID(),
      saleId: values.saleId,
      items,
      method: (values.method ?? "DUE") as PayMethod,
      restock: form.has("restock"),
      reason: values.reason ?? "",
    });
    return "Return saved.";
  }, values);
}
