import type { Metadata } from "next";
import { PageBody } from "@/components/admin/page-body";
import { Chip } from "@/components/ui/chip";
import { formatDate, formatExpiry, formatTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { PAY_METHODS, plural } from "@/lib/options";
import { requireUser } from "@/server/auth/current-user";
import { getSale } from "@/server/billing/service";
import { orNotFound } from "@/server/or-not-found";
import { ReturnForm } from "./return-form";

export const metadata: Metadata = { title: "Bill" };

export default function BillPage({ params }: PageProps<"/admin/bills/[id]">) {
  return (
    <PageBody title="Bill">
      <Bill params={params} />
    </PageBody>
  );
}

async function Bill({ params }: Pick<PageProps<"/admin/bills/[id]">, "params">) {
  const user = await requireUser();
  const s = await orNotFound(getSale(user, (await params).id));
  return (
    <div className="flex flex-col items-start gap-8 xl:flex-row">
      <section className="w-full min-w-0 grow">
        <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-lg">
          <strong className="text-2xl">Bill {s.number}</strong>
          <span>{formatDate(s.at)}, {formatTime(s.at)}</span>
          <Chip look={s.method === "DUE" ? "warn" : "ok"}>{PAY_METHODS[s.method]}</Chip>
          <a href={`/admin/print/${s.id}`} target="_blank" className="py-2 font-semibold text-leaf underline">Print</a>
        </div>
        <p className="mb-5">
          Customer: <strong>{s.customerName || "Walk-in customer"}</strong>{s.customerPhone && `, ${s.customerPhone}`}
          {s.doctorName && <><br />Doctor: <strong>{s.doctorName}</strong></>}
        </p>
        <div className="table-box">
          <table className="table min-w-[520px]">
            <thead>
              <tr>
                <th scope="col">Medicine</th>
                <th scope="col">Batch and expiry</th>
                <th scope="col" className="num">Quantity</th>
                <th scope="col" className="num">Amount</th>
              </tr>
            </thead>
            <tbody>
              {s.items.map((i) => (
                <tr key={i.id}>
                  <th scope="row">{i.brand}</th>
                  <td>{i.batchNo}, {formatExpiry(i.expiry)}</td>
                  <td className="num">
                    {i.qty}
                    {i.returnedQty > 0 && <span className="block text-[15px] text-danger">{i.returnedQty} returned</span>}
                  </td>
                  <td className="num">{formatMoney(i.gross)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="mt-4 ml-auto max-w-xs">
          {[
            ["Medicines at MRP", s.gross],
            ...(s.discount ? [[`Discount ${s.discountPercent}%`, -s.discount]] : []),
            ["GST included", s.gst],
            ...(s.roundOff ? [["Round off", s.roundOff]] : []),
          ].map(([name, value]) => (
            <div key={name} className="flex justify-between py-0.5"><dt>{name}</dt><dd>{formatMoney(value as number)}</dd></div>
          ))}
          <div className="mt-2 flex justify-between border-t border-line pt-2 text-2xl font-bold"><dt>Total</dt><dd>{formatMoney(s.total)}</dd></div>
          {s.refunded > 0 && <div className="flex justify-between font-semibold text-danger"><dt>Returned</dt><dd>{formatMoney(s.refunded)}</dd></div>}
        </dl>
        {s.returns.length > 0 && (
          <>
            <h2 className="mt-8 mb-2 text-2xl font-bold">Returns</h2>
            <ul>
              {s.returns.map((r) => (
                <li key={r.id} className="flex flex-wrap justify-between gap-x-6 border-t border-line py-3">
                  <span>
                    {r.items.map((i) => `${i.brand}, ${i.qty}`).join("; ")}
                    <span className="block text-[15px] text-muted">
                      {formatDate(r.at)}. {r.reason}. {r.restocked ? "Put back in stock" : "Not put back in stock"}.
                    </span>
                  </span>
                  <strong>{formatMoney(r.refund)}</strong>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      {s.items.some((i) => i.returnedQty < i.qty) && (
        <ReturnForm
          key={s.returns.length}
          saleId={s.id}
          method={s.method}
          hasAccount={s.hasAccount}
          items={s.items
            .filter((i) => i.returnedQty < i.qty)
            .map((i) => ({ id: i.id, name: `${i.brand}, ${i.batchNo}`, left: i.qty - i.returnedQty, leftText: plural(i.qty - i.returnedQty, i.unit) }))}
        />
      )}
    </div>
  );
}
