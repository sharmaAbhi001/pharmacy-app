import type { Metadata } from "next";
import { PageBody } from "@/components/admin/page-body";
import { dayOf } from "@/lib/dates";
import { requireUser } from "@/server/auth/current-user";
import { supplierNames } from "@/server/dues/service";
import { medicineNames } from "@/server/medicines/service";
import { PurchaseForm } from "./purchase-form";

export const metadata: Metadata = { title: "Add stock" };

export default function NewPurchasePage() {
  return (
    <PageBody title="Add stock">
      <NewPurchase />
    </PageBody>
  );
}

async function NewPurchase() {
  const user = await requireUser();
  const [medicines, suppliers] = await Promise.all([medicineNames(user), supplierNames(user)]);
  return <PurchaseForm medicines={medicines} suppliers={suppliers} today={dayOf(new Date())} isOwner={user.role === "OWNER"} />;
}
