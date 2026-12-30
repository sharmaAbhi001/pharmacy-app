import type { Metadata } from "next";
import Link from "next/link";
import { PageBody } from "@/components/admin/page-body";
import { LinkButton } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Pager, pageNumber } from "@/components/ui/pager";
import { formatDay } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { PURCHASE_METHODS } from "@/lib/options";
import { requireUser } from "@/server/auth/current-user";
import { listPurchases } from "@/server/purchases/service";

export const metadata: Metadata = { title: "Supplier bills" };

export default function PurchasesPage({ searchParams }: PageProps<"/admin/purchases">) {
  return (
    <PageBody title="Supplier bills" actions={<LinkButton href="/admin/purchases/new">Add stock</LinkButton>}>
      <Purchases searchParams={searchParams} />
    </PageBody>
  );
}

async function Purchases({ searchParams }: Pick<PageProps<"/admin/purchases">, "searchParams">) {
  const user = await requireUser();
  const { rows, page, pages } = await listPurchases(user, pageNumber((await searchParams).page));
  if (!rows.length) return <p className="border-t border-line py-5 text-lg">No supplier bills yet. Add stock with a supplier’s bill, and it shows here.</p>;
  return (
    <>
      <div className="table-box">
        <table className="table min-w-[640px]">
          <thead>
            <tr>
              <th scope="col">Supplier</th>
              <th scope="col">Bill number</th>
              <th scope="col">Bill date</th>
              <th scope="col" className="num">Total</th>
              <th scope="col">Payment</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <th scope="row">{p.supplier}</th>
                <td>
                  <Link href={`/admin/purchases/${p.id}`} className="inline-block py-2 font-semibold text-leaf underline">
                    {p.billNo}
                  </Link>
                </td>
                <td className="whitespace-nowrap">{formatDay(p.billDate)}</td>
                <td className="num">{formatMoney(p.total)}</td>
                <td>
                  {p.isCancelled ? <Chip look="danger">Cancelled</Chip> : <Chip look={p.method === "DUE" ? "warn" : "ok"}>{PURCHASE_METHODS[p.method]}</Chip>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={page} pages={pages} path="/admin/purchases" />
    </>
  );
}
