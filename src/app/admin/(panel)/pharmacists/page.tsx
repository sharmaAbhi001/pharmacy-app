import type { Metadata } from "next";
import { OwnerOnly, PageBody } from "@/components/admin/page-body";
import { requireUser } from "@/server/auth/current-user";
import { listPharmacists } from "@/server/shop/service";
import { PharmacistForm } from "./pharmacist-form";

export const metadata: Metadata = { title: "Pharmacists" };

export default function PharmacistsPage() {
  return (
    <PageBody title="Pharmacists">
      <Pharmacists />
    </PageBody>
  );
}

async function Pharmacists() {
  const user = await requireUser();
  if (user.role !== "OWNER") return <OwnerOnly />;
  const pharmacists = await listPharmacists(user);
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      {pharmacists.map((p) => (
        <PharmacistForm key={p.id} pharmacist={p} />
      ))}
      <PharmacistForm key={`new-${pharmacists.length}`} />
    </div>
  );
}
