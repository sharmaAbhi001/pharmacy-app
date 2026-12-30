import type { Metadata } from "next";
import { OwnerOnly, PageBody } from "@/components/admin/page-body";
import { requireUser } from "@/server/auth/current-user";
import { getShop } from "@/server/shop/service";
import { ShopForm } from "./shop-form";

export const metadata: Metadata = { title: "Shop and licence" };

export default function ShopPage() {
  return (
    <PageBody title="Shop and licence">
      <Shop />
    </PageBody>
  );
}

async function Shop() {
  const user = await requireUser();
  if (user.role !== "OWNER") return <OwnerOnly />;
  return <ShopForm shop={await getShop(user)} />;
}
