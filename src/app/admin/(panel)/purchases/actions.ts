"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/current-user";
import { cancelPurchase, PurchaseError, savePurchase, type PurchaseInput, type PurchaseRow, type RowProblem } from "@/server/purchases/service";
import { runAction } from "@/server/run-action";
import type { FormState } from "@/lib/form-state";

export type PurchaseResult = FormState & { problems?: RowProblem[] };

const FIELDS: (keyof PurchaseRow)[] = ["medicine", "batch", "expiry", "packs", "free", "rate", "discount", "mrp"];
const text = (value: unknown) => (typeof value === "string" ? value.slice(0, 200) : "");

export async function addPurchase(input: PurchaseInput): Promise<PurchaseResult> {
  const user = await requireUser();
  const rows = (Array.isArray(input?.rows) ? input.rows : []).map(
    (row) => Object.fromEntries(FIELDS.map((f) => [f, text(row?.[f])])) as PurchaseRow,
  );
  let problems: RowProblem[] | undefined;
  const result = await runAction(async () => {
    try {
      const saved = await savePurchase(user, {
        supplier: text(input.supplier),
        billNo: text(input.billNo),
        billDate: text(input.billDate),
        method: input.method,
        rows,
      });
      return `Purchase saved. ${saved.packs === 1 ? "1 pack" : `${saved.packs} packs`} added to stock.`;
    } catch (error) {
      if (error instanceof PurchaseError) problems = error.problems;
      throw error;
    }
  });
  return { ...result, problems };
}

export async function cancel(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = String(form.get("id"));
  const result = await runAction(() => cancelPurchase(user, id));
  if (result.status === "success") redirect(`/admin/purchases/${id}`);
  return result;
}
