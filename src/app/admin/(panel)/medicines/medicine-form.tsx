"use client";

import { useActionState } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { Check } from "@/components/ui/check";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { optionsFrom, Select } from "@/components/ui/select";
import { idle } from "@/lib/form-state";
import { CATEGORIES, GST_RATES, UNITS } from "@/lib/options";
import type { MedicineRow } from "@/server/medicines/service";
import { changeMedicine } from "./actions";

export function MedicineForm({ medicine }: { medicine?: MedicineRow }) {
  const [state, action, pending] = useActionState(changeMedicine, idle);
  const start: Record<string, string> = medicine
    ? Object.fromEntries(Object.entries(medicine).map(([k, v]) => [k, String(v)]))
    : { category: "Tablets", unit: "tablet", gstRate: "5", reorderLevel: "10" };
  const text = (name: string) => ({
    name,
    defaultValue: state.values?.[name] ?? start[name] ?? "",
    error: state.fieldErrors?.[name],
  });
  const isOn = (name: string, first: boolean) => (state.values ? name in state.values : first);

  return (
    <form action={action} noValidate className="grid max-w-3xl gap-4 sm:grid-cols-6">
      {medicine && <input type="hidden" name="id" value={medicine.id} />}
      <Field label="Brand name" {...text("brand")} className="sm:col-span-3" />
      <Field label="Salt or generic name" {...text("salt")} className="sm:col-span-3" />
      <Field label="Manufacturer" {...text("maker")} className="sm:col-span-3" />
      <Select label="Type" {...text("category")} options={optionsFrom(CATEGORIES)} className="sm:col-span-3" />
      <Select label="Sold as" {...text("unit")} options={optionsFrom(UNITS)} className="sm:col-span-2" />
      <Field
        label="How many in one pack"
        {...text("unitsPerPack")}
        inputMode="numeric"
        hint="15 for a strip of 15. 1 for a bottle."
        className="sm:col-span-2"
      />
      <Select
        label="GST included in MRP"
        {...text("gstRate")}
        options={Object.fromEntries(GST_RATES.map((r) => [r, `${r}%`]))}
        className="sm:col-span-2"
      />
      <Field label="Rack" {...text("rack")} className="sm:col-span-2" />
      <Field label="Low stock at or below" {...text("reorderLevel")} inputMode="numeric" hint="In tablets, bottles and so on" className="sm:col-span-2" />
      <Field label="Barcode" {...text("barcode")} hint="Optional" className="sm:col-span-2" />
      <div className="sm:col-span-6">
        <Check
          label="Needs a prescription"
          hint="Shows the red line, and billing asks for the doctor’s name."
          name="needsPrescription"
          defaultChecked={isOn("needsPrescription", medicine?.needsPrescription ?? false)}
        />
        <Check label="Show on website" name="isListed" defaultChecked={isOn("isListed", medicine?.isListed ?? true)} />
      </div>
      <p className="text-muted sm:col-span-6">
        Quantity, expiry and MRP are not here because they belong to a batch. They come from purchases or a stock import.
      </p>
      <div className="flex flex-col items-start gap-4 sm:col-span-6">
        <FormMessage state={state} />
        <div className="flex flex-wrap gap-2.5">
          <Button type="submit" disabled={pending}>
            Save medicine
          </Button>
          <LinkButton look="secondary" href="/admin/medicines">
            Back to medicines
          </LinkButton>
        </div>
      </div>
    </form>
  );
}
