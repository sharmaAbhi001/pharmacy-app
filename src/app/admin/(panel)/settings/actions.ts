"use server";

import type { FormState } from "@/lib/form-state";
import { requireUser, startSession } from "@/server/auth/current-user";
import { UserError } from "@/server/errors";
import { fieldErrors } from "@/server/field-errors";
import { runAction } from "@/server/run-action";
import { saveWebsiteSettings } from "@/server/shop/service";
import { changePasswordSchema } from "@/server/users/schemas";
import { changeOwnPassword } from "@/server/users/service";

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const input = changePasswordSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { status: "error", fieldErrors: fieldErrors(input.error) };
  try {
    await changeOwnPassword(user, input.data.currentPassword, input.data.newPassword);
  } catch (error) {
    if (!(error instanceof UserError)) throw error;
    return { status: "error", fieldErrors: { currentPassword: error.message } };
  }
  await startSession(user.id);
  return { status: "success", message: "Password changed." };
}

export async function changeWebsite(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return runAction(async () => {
    await saveWebsiteSettings(user, {
      showMrp: form.has("showMrp"),
      showQuantity: form.has("showQuantity"),
      showHospitalPrices: form.has("showHospitalPrices"),
    });
    return "Settings saved.";
  });
}
