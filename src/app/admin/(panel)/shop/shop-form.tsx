"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { idle } from "@/lib/form-state";
import type { Shop } from "@/server/shop/service";
import { changeShop } from "./actions";

export function ShopForm({ shop }: { shop: Shop }) {
  const [state, action, pending] = useActionState(changeShop, idle);
  const field = (name: keyof Shop, label: string, more: Partial<React.ComponentProps<typeof Field>> = {}) => (
    <Field
      label={label}
      name={name}
      defaultValue={state.values?.[name] ?? String(shop[name])}
      error={state.fieldErrors?.[name]}
      {...more}
    />
  );
  const wide = { className: "sm:col-span-2" };
  return (
    <form action={action} noValidate>
      <Section title="Drug licence" note="Copy these exactly as printed on your licence.">
        {field("name", "Pharmacy name", wide)}
        {field("licenceHolder", "Licence holder", wide)}
        {field("form20", "Form 20 number")}
        {field("form21", "Form 21 number")}
        {field("licenceValidTill", "Valid until", { type: "date" })}
        {field("gstin", "GSTIN", { hint: "Printed on bills. Leave empty if you have none." })}
      </Section>
      <Section title="Address" note="Use the address on your licence.">
        {field("address", "Shop and street", wide)}
        {field("city", "City")}
        {field("pincode", "PIN code", { inputMode: "numeric" })}
      </Section>
      <Section title="Contact" note="Customers see these on the website.">
        {field("phone", "Phone", { type: "tel" })}
        {field("whatsapp", "WhatsApp", { type: "tel" })}
      </Section>
      <Section title="Opening hours" note="Leave Sunday empty if the shop is closed.">
        {field("hoursWeek", "Monday to Saturday", { placeholder: "8 am to 10 pm" })}
        {field("hoursSunday", "Sunday", { placeholder: "9 am to 2 pm" })}
      </Section>
      <div className="flex flex-col items-start gap-4 border-t border-line pt-6">
        {state.fieldErrors && <FormMessage state={{ status: "error", message: "Fix the fields marked in red." }} />}
        <FormMessage state={state} />
        <Button type="submit" disabled={pending}>
          Save details
        </Button>
      </div>
    </form>
  );
}

function Section({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-4 border-t border-line py-7 lg:grid-cols-[minmax(180px,1fr)_2.4fr]">
      <div>
        <h2 className="text-2xl font-bold">{title}</h2>
        <p className="mt-1 max-w-[34ch] text-muted">{note}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}
