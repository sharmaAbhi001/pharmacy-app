"use server";

import type { FormState } from "@/lib/form-state";
import type { AdjustReason } from "@/lib/options";
import { requireUser } from "@/server/auth/current-user";
import { runAction, textValues } from "@/server/run-action";
import { adjustBatch, markUnchanged } from "@/server/stock/service";

export async function changeStock(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = textValues(form);
  if (!/^\d+$/.test(values.quantity)) return { status: "error", fieldErrors: { quantity: "Enter a whole number." } };
  return runAction(async () => {
    await adjustBatch(user, {
      batchId: values.batchId,
      seen: Number(values.seen),
      quantity: Number(values.quantity),
      reason: values.reason as AdjustReason,
      note: values.note ?? "",
    });
    return "Adjustment saved.";
  });
}

export async function confirmUnchanged(): Promise<void> {
  const user = await requireUser();
  await runAction(() => markUnchanged(user));
}
