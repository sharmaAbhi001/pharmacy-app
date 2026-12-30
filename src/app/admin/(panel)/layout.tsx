import { Suspense } from "react";
import { AdminMenu } from "@/components/admin/menu";
import { navFor } from "@/lib/admin-nav";
import { requireUser } from "@/server/auth/current-user";
import { signOut } from "../actions";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh lg:flex">
      <aside className="bg-leaf px-4 py-4 text-white lg:w-[248px] lg:shrink-0 lg:py-5">
        <Suspense fallback={<p className="px-3.5 text-xl font-bold">Loading</p>}>
          <Menu />
        </Suspense>
      </aside>
      <main className="min-w-0 grow px-4 py-6 sm:px-6 lg:px-10 lg:py-9">{children}</main>
    </div>
  );
}

async function Menu() {
  const user = await requireUser();
  return (
    <AdminMenu
      shopName={user.pharmacyName}
      userName={user.name}
      groups={navFor(user.role)}
      signOut={signOut}
    />
  );
}
