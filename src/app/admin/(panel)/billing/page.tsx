import type { Metadata } from "next";
import { PageBody } from "@/components/admin/page-body";
import { LinkButton } from "@/components/ui/button";
import { requireUser } from "@/server/auth/current-user";
import { BillingScreen } from "./billing-screen";

export const metadata: Metadata = { title: "New bill" };

export default function BillingPage() {
  return (
    <PageBody title="New bill" actions={<LinkButton look="secondary" href="/admin/bills">See today’s bills</LinkButton>}>
      <Billing />
    </PageBody>
  );
}

async function Billing() {
  await requireUser();
  return <BillingScreen />;
}
