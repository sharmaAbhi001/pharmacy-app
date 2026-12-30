import type { Metadata } from "next";
import { PageBody } from "@/components/admin/page-body";
import { requireUser } from "@/server/auth/current-user";
import { listStaff } from "@/server/users/service";
import { AddStaffForm } from "./add-staff-form";
import { StaffList } from "./staff-list";

export const metadata: Metadata = { title: "Staff" };

export default function StaffPage() {
  return (
    <PageBody title="Staff">
      <Staff />
    </PageBody>
  );
}

async function Staff() {
  const user = await requireUser();
  if (user.role !== "OWNER") {
    return (
      <p className="text-lg">Only the owner can open this page.</p>
    );
  }
  const staff = await listStaff(user);
  return (
    <div className="flex flex-col items-start gap-8 xl:flex-row">
      <section className="w-full min-w-0 grow">
        <h2 className="mb-3 text-2xl font-bold">People who can sign in</h2>
        <StaffList staff={staff} />
      </section>
      <section className="w-full rounded-xl bg-mist p-6 xl:w-[340px] xl:shrink-0">
        <h2 className="mb-4 text-2xl font-bold">Add staff</h2>
        <AddStaffForm />
      </section>
    </div>
  );
}
