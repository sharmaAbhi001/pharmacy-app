import type { Metadata } from "next";
import { PageBody } from "@/components/admin/page-body";
import { requireUser } from "@/server/auth/current-user";
import { MedicineForm } from "../medicine-form";

export const metadata: Metadata = { title: "Add medicine" };

export default function NewMedicinePage() {
  return (
    <PageBody title="Add medicine">
      <NewMedicine />
    </PageBody>
  );
}

async function NewMedicine() {
  await requireUser();
  return <MedicineForm />;
}
