import type { Metadata } from "next";
import { PageBody } from "@/components/admin/page-body";
import { requireUser } from "@/server/auth/current-user";
import { getMedicine } from "@/server/medicines/service";
import { orNotFound } from "@/server/or-not-found";
import { MedicineForm } from "../medicine-form";

export const metadata: Metadata = { title: "Edit medicine" };

export default function EditMedicinePage({ params }: PageProps<"/admin/medicines/[id]">) {
  return (
    <PageBody title="Edit medicine">
      <EditMedicine params={params} />
    </PageBody>
  );
}

async function EditMedicine({ params }: Pick<PageProps<"/admin/medicines/[id]">, "params">) {
  const user = await requireUser();
  const { id } = await params;
  return <MedicineForm key={id} medicine={await orNotFound(getMedicine(user, id))} />;
}
