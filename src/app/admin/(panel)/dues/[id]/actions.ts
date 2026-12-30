"use server";

import type { FormState } from "@/lib/form-state";
import { formatMoney, parseMoney } from "@/lib/money";
import type { SettleMethod } from "@/lib/options";
import { requireUser } from "@/server/auth/current-user";
import { recordPayment } from "@/server/dues/service";
import { UserError } from "@/server/errors";
import { runAction, textValues } from "@/server/run-action";

export async function savePayment(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = textValues(form);
  return runAction(async () => {
    const amount = parseMoney(values.amount ?? "");
    if (!amount) throw new UserError("Write the amount like 250 or 250.50.", "amount");
    await recordPayment(user, values.id, amount, values.method as SettleMethod);
    return `${formatMoney(amount)} saved.`;
  }, values);
}
