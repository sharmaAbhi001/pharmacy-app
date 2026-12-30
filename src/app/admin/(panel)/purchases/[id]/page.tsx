import type { Metadata } from "next";
import { PageBody } from "@/components/admin/page-body";
import { Chip } from "@/components/ui/chip";
import { formatDay, formatExpiry } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { PURCHASE_METHODS } from "@/lib/options";
import { requireUser } from "@/server/auth/current-user";
import { orNotFound } from "@/server/or-not-found";
import { getPurchase } from "@/server/purchases/service";
import { CancelForm } from "./cancel-form";

export const metadata: Metadata = { title: "Purchase" };

export default function PurchasePage({ params }: PageProps<"/admin/purchases/[id]">) {
  return (
    <PageBody title="Purchase">
      <Purchase params={params} />
    </PageBody>
  );
}

async function Purchase({ params }: Pick<PageProps<"/admin/purchases/[id]">, "params">) {
  const user = await requireUser();
  const p = await orNotFound(getPurchase(user, (await params).id));
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-lg">
        <strong className="text-2xl">{p.supplier}</strong>
        <span>Bill {p.billNo}</span>
        <span>{formatDay(p.billDate)}</span>
        {p.isCancelled ? <Chip look="danger">Cancelled</Chip> : <Chip look={p.method === "DUE" ? "warn" : "ok"}>{PURCHASE_METHODS[p.method]}</Chip>}
      </div>
      <div className="table-box">
        <table className="table min-w-[760px]">
          <thead>
            <tr>
              <th scope="col">Medicine</th>
              <th scope="col">Batch</th>
              <th scope="col">Expiry</th>
              <th scope="col" className="num">Packs</th>
              <th scope="col" className="num">Free</th>
              <th scope="col" className="num">Rate</th>
              <th scope="col" className="num">Disc %</th>
              <th scope="col" className="num">MRP</th>
              <th scope="col" className="num">Amount</th>
            </tr>
          </thead>
          <tbody>
            {p.items.map((i) => (
              <tr key={i.id}>
                <th scope="row">{i.brand}</th>
                <td>{i.batchNo}</td>
                <td className="whitespace-nowrap">{formatExpiry(i.expiry)}</td>
                <td className="num">{i.packs}</td>
                <td className="num">{i.freePacks}</td>
                <td className="num">{formatMoney(i.rate)}</td>
                <td className="num">{i.discountPercent}</td>
                <td className="num">{formatMoney(i.mrp)}</td>
                <td className="num">{formatMoney(i.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="mt-4 ml-auto max-w-xs">
        {[["Before GST", p.taxable], ["GST", p.gst], ["Round off", p.roundOff]].map(([name, value]) => (
          <div key={name} className="flex justify-between py-0.5">
            <dt>{name}</dt>
            <dd>{formatMoney(value as number)}</dd>
          </div>
        ))}
        <div className="mt-2 flex justify-between border-t border-line pt-2 text-2xl font-bold">
          <dt>Total</dt>
          <dd>{formatMoney(p.total)}</dd>
        </div>
      </dl>
      {user.role === "OWNER" && !p.isCancelled && <CancelForm id={p.id} />}
    </>
  );
}
