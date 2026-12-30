"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { Select } from "@/components/ui/select";
import { idle } from "@/lib/form-state";
import { formatMoney, moneyInput, parseMoney } from "@/lib/money";
import { SETTLE_METHODS } from "@/lib/options";
import { savePayment } from "./actions";

export function PaymentForm({ id, due, isCustomer }: { id: string; due: number; isCustomer: boolean }) {
  const [state, action, pending] = useActionState(savePayment, idle);
  // While the box is untouched it shows the full due, also after a part is paid.
  const [typed, setTyped] = useState<string | null>(null);
  const amount = typed ?? moneyInput(due);
  const left = due - (parseMoney(amount) ?? 0);
  return (
    <form
      action={(form) => {
        setTyped(null);
        action(form);
      }}
      noValidate
      className="flex w-full flex-col gap-4 rounded-xl bg-mist p-6 xl:w-[340px] xl:shrink-0"
    >
      <h2 className="text-2xl font-bold">{isCustomer ? "Payment received" : "Pay supplier"}</h2>
      <input type="hidden" name="id" value={id} />
      <Field label="Amount (Rs)" name="amount" inputMode="decimal" value={amount} onChange={(e) => setTyped(e.target.value)} error={state.fieldErrors?.amount} />
      <Select label="Paid by" name="method" defaultValue={state.values?.method ?? "CASH"} options={isCustomer ? { CASH: "Cash", UPI: "UPI", CARD: "Card", BANK: "Bank transfer" } : SETTLE_METHODS} />
      <p className="font-semibold">
        {left > 0 ? `${formatMoney(left)} will still be due.` : left === 0 ? "This clears the full amount." : "This is more than the amount due."}
      </p>
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving" : "Save payment"}
      </Button>
    </form>
  );
}
