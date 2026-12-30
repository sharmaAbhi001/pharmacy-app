import type { Metadata } from "next";
import { OwnerOnly, PageBody } from "@/components/admin/page-body";
import { requireUser } from "@/server/auth/current-user";
import { ImportScreen } from "./import-screen";

export const metadata: Metadata = { title: "Import stock" };

export default function ImportPage() {
  return (
    <PageBody title="Import stock">
      <Import />
    </PageBody>
  );
}

async function Import() {
  const user = await requireUser();
  return user.role === "OWNER" ? <ImportScreen /> : <OwnerOnly />;
}
