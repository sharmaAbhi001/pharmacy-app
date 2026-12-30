"use server";

import type { FormState } from "@/lib/form-state";
import { requireUser } from "@/server/auth/current-user";
import { fieldErrors } from "@/server/field-errors";
import { runAction, textValues } from "@/server/run-action";
import { deletePharmacist, pharmacistSchema, savePharmacist } from "@/server/shop/service";

export async function changePharmacist(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = textValues(form);
  const input = pharmacistSchema.safeParse({
    ...values,
    photoConsent: form.has("photoConsent"),
    isShown: form.has("isShown"),
  });
  if (!input.success) return { status: "error", fieldErrors: fieldErrors(input.error), values };
  const file = form.get("photo");
  const photo = file instanceof File && file.size ? new Uint8Array(await file.arrayBuffer()) : null;
  return runAction(async () => {
    await savePharmacist(user, values.id || null, input.data, photo);
    return "Pharmacist saved.";
  }, values);
}

export async function removePharmacist(form: FormData): Promise<void> {
  const user = await requireUser();
  await runAction(() => deletePharmacist(user, String(form.get("id"))));
}
