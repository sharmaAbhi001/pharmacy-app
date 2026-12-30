"use server";

import type { FormState } from "@/lib/form-state";
import { requireUser } from "@/server/auth/current-user";
import { saveSale, type SaleInput } from "@/server/billing/service";
import { runAction } from "@/server/run-action";

export type SaveResult = FormState & { saved?: { id: string; number: number } };

export async function saveBill(input: SaleInput): Promise<SaveResult> {
  const user = await requireUser();
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  let saved: SaveResult["saved"];
  const result = await runAction(async () => {
    saved = await saveSale(user, {
      key: text(input?.key),
      items: (Array.isArray(input?.items) ? input.items : []).map((i) => ({ batchId: text(i?.batchId), qty: Number(i?.qty) })),
      discountPercent: Number(input.discountPercent),
      method: input.method,
      customerName: text(input.customerName),
      customerPhone: text(input.customerPhone),
      doctorName: text(input.doctorName),
      expectedTotal: Number(input.expectedTotal),
    });
  });
  return { ...result, saved };
}
