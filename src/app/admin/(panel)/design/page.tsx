import type { Metadata } from "next";
import { OwnerOnly, PageBody } from "@/components/admin/page-body";
import { LinkButton } from "@/components/ui/button";
import { requireUser } from "@/server/auth/current-user";
import { getDesign } from "@/server/shop/design";
import { DesignForm } from "./design-form";

export const metadata: Metadata = { title: "Website design" };

export default function DesignPage() {
  return (
    <PageBody title="Website design" actions={<LinkButton look="secondary" href="/" target="_blank">View website</LinkButton>}>
      <Design />
    </PageBody>
  );
}

async function Design() {
  const user = await requireUser();
  if (user.role !== "OWNER") return <OwnerOnly />;
  return <DesignForm design={await getDesign(user)} shopName={user.pharmacyName} />;
}
