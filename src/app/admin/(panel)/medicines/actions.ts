"use server";

import type { FormState } from "@/lib/form-state";
import { requireUser } from "@/server/auth/current-user";
import { fieldErrors } from "@/server/field-errors";
import { medicineSchema, saveMedicine } from "@/server/medicines/service";
import { runAction, textValues } from "@/server/run-action";

export async function changeMedicine(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = textValues(form);
  const input = medicineSchema.safeParse({
    ...values,
    needsPrescription: form.has("needsPrescription"),
    isListed: form.has("isListed"),
  });
  if (!input.success) return { status: "error", fieldErrors: fieldErrors(input.error), values };
  return runAction(async () => {
    await saveMedicine(user, values.id || null, input.data);
    return `${input.data.brand} saved.`;
  }, values);
}
