"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Check } from "@/components/ui/check";
import { FormMessage } from "@/components/ui/form-message";
import { idle } from "@/lib/form-state";
import type { Shop } from "@/server/shop/service";
import { changeWebsite } from "./actions";

export function WebsiteForm({ shop }: { shop: Pick<Shop, "showMrp" | "showQuantity" | "showHospitalPrices"> }) {
  const [state, action, pending] = useActionState(changeWebsite, idle);
  return (
    <form action={action} className="flex flex-col items-start gap-1">
      <Check name="showMrp" defaultChecked={shop.showMrp} label="Show MRP" hint="Adds the price to the medicine list" />
      <Check name="showQuantity" defaultChecked={shop.showQuantity} label="Show exact quantity" hint="Shows 42 instead of Available" />
      <Check
        name="showHospitalPrices"
        defaultChecked={shop.showHospitalPrices}
        label="Show hospital pharmacy prices"
        hint="Shows your purchase price (PTR) and the patient price (PTC) to everyone. For hospital pharmacies."
      />
      <div className="mt-3 flex flex-col items-start gap-4">
        <FormMessage state={state} />
        <Button type="submit" disabled={pending}>
          Save settings
        </Button>
      </div>
    </form>
  );
}
