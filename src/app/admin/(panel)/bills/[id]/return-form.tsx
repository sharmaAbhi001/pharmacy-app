"use client";

import { useActionState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Check } from "@/components/ui/check";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { optionsFrom, Select } from "@/components/ui/select";
import { idle } from "@/lib/form-state";
import { PAY_METHODS, type PayMethod } from "@/lib/options";
import { returnItems } from "./actions";

type Item = { id: string; name: string; left: number; leftText: string };
const REASONS = ["Customer did not need it", "Wrong medicine", "Damaged", "Billing mistake"];

export function ReturnForm({ saleId, items, method, hasAccount }: { saleId: string; items: Item[]; method: PayMethod; hasAccount: boolean }) {
  const [state, action, pending] = useActionState(returnItems, idle);
  // One key for this return, so pressing Save twice still gives one return.
  const key = useRef<string | null>(null);
  const refunds: Record<string, string> = { CASH: PAY_METHODS.CASH, UPI: PAY_METHODS.UPI, CARD: PAY_METHODS.CARD };
  if (hasAccount) refunds.DUE = "Reduce the due";
  const typed = (name: string) => state.values?.[name];

  return (
    <form
      action={(form) => {
        key.current ??= crypto.randomUUID();
        form.set("key", key.current);
        action(form);
      }}
      noValidate
      className="flex w-full flex-col gap-4 rounded-xl bg-mist p-6 xl:w-[340px] xl:shrink-0"
    >
      <h2 className="text-2xl font-bold">Return medicines</h2>
      <input type="hidden" name="saleId" value={saleId} />
      {items.map((i) => (
        <Field key={i.id} label={i.name} name={`qty-${i.id}`} inputMode="numeric" defaultValue={typed(`qty-${i.id}`)} placeholder="0" hint={`${i.leftText} can be returned`} />
      ))}
      <Select label="Reason" name="reason" defaultValue={typed("reason") ?? REASONS[0]} options={optionsFrom(REASONS)} />
      {method === "DUE" ? (
        <p>This bill was not paid at the counter, so the return reduces the customer’s due.</p>
      ) : (
        <Select label="Refund by" name="method" defaultValue={typed("method") ?? method} options={refunds} />
      )}
      <Check label="Put back in stock" hint="Leave this off if the strip is cut, open or damaged." name="restock" defaultChecked={state.values ? "restock" in state.values : true} />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>
        Save return
      </Button>
    </form>
  );
}
