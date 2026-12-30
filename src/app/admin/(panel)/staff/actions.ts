"use server";

import type { FormState } from "@/lib/form-state";
import { requireUser } from "@/server/auth/current-user";
import { fieldErrors } from "@/server/field-errors";
import { runAction } from "@/server/run-action";
import { newPassword, personSchema } from "@/server/users/schemas";
import { addStaff, resetStaffPassword, setStaffActive } from "@/server/users/service";

// The service checks that the person is the owner, so these actions
// stay safe even when someone calls them without using the page.

export async function createStaff(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = { name: String(form.get("name") ?? ""), email: String(form.get("email") ?? "") };
  const input = personSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { status: "error", fieldErrors: fieldErrors(input.error), values };
  return runAction(async () => {
    await addStaff(user, input.data);
    return `${input.data.name} can sign in now.`;
  }, values);
}

export async function changeStaffAccess(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const isActive = form.get("isActive") === "true";
  return runAction(() => setStaffActive(user, String(form.get("staffId")), isActive));
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const password = newPassword.safeParse(form.get("password"));
  if (!password.success) {
    return { status: "error", fieldErrors: { password: password.error.issues[0].message } };
  }
  return runAction(async () => {
    await resetStaffPassword(user, String(form.get("staffId")), password.data);
    return "Password saved. Tell them the new password.";
  });
}
