import type { Metadata } from "next";
import { Suspense } from "react";
import { PrintButton } from "@/components/admin/print-button";
import { halves } from "@/lib/bill-math";
import { formatDate, formatExpiry, formatTime } from "@/lib/dates";
import { formatMoney, moneyInput } from "@/lib/money";
import { requireUser } from "@/server/auth/current-user";
import { getSale } from "@/server/billing/service";
import { orNotFound } from "@/server/or-not-found";
import { getShop } from "@/server/shop/service";

export const metadata: Metadata = { title: "Print bill" };

export default function PrintPage({ params }: PageProps<"/admin/print/[id]">) {
  return (
    <Suspense fallback={<p className="p-6">Loading</p>}>
      <PrintedBill params={params} />
    </Suspense>
  );
}

async function PrintedBill({ params }: Pick<PageProps<"/admin/print/[id]">, "params">) {
  const user = await requireUser();
  const [s, shop] = await Promise.all([orNotFound(getSale(user, (await params).id)), getShop(user)]);
  const rates = [...new Set(s.items.map((i) => i.gstRate))].sort((a, b) => a - b);
  const licences = [shop.form20, shop.form21].filter(Boolean).join(", ");
  const address = [shop.address, [shop.city, shop.pincode].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return (
    <main className="mx-auto max-w-[640px] bg-white p-6 text-base text-black sm:p-10 print:max-w-none print:p-0">
      <style>{"@page { size: A5; margin: 10mm }"}</style>
      <PrintButton />
      <div className="flex items-start justify-between gap-5">
        <div>
          <h1 className="text-[28px] leading-tight font-bold">{shop.name}</h1>
          <p className="mt-1">
            {address}
            {shop.phone && <><br />Phone {shop.phone}</>}
          </p>
        </div>
        <p className="text-right whitespace-nowrap">
          <strong className="text-xl">Bill {s.number}</strong><br />
          {formatDate(s.at)}<br />
          {formatTime(s.at)}
        </p>
      </div>
      {(licences || shop.gstin) && (
        <p className="my-3 border-y border-black py-2">
          {licences && <>Drug licence: {licences}<br /></>}
          {shop.gstin && <>GSTIN: {shop.gstin}</>}
        </p>
      )}
      <p className="my-3">
        Patient: <strong>{s.customerName || "Walk-in customer"}</strong>
        {s.doctorName && <><br />Doctor: <strong>{s.doctorName}</strong></>}
      </p>
      <table className="w-full border-collapse [&_td]:px-1 [&_td]:py-1.5 [&_th]:px-1 [&_th]:py-1.5">
        <thead>
          <tr className="border-b border-black text-left">
            <th scope="col">Medicine</th>
            <th scope="col">Batch</th>
            <th scope="col">Expiry</th>
            <th scope="col" className="text-right">Qty</th>
            <th scope="col" className="text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {s.items.map((i) => (
            <tr key={i.id} className="border-b border-[#cccccc]">
              <th scope="row" className="text-left font-semibold">{i.brand}</th>
              <td>{i.batchNo}</td>
              <td className="whitespace-nowrap">{formatExpiry(i.expiry)}</td>
              <td className="text-right">{i.qty}</td>
              <td className="text-right">{moneyInput(i.gross)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 flex justify-between gap-8">
        <div>
          <p>Prices include GST</p>
          {rates.map((rate) => {
            const items = s.items.filter((i) => i.gstRate === rate);
            const { cgst, sgst } = halves(items.reduce((n, i) => n + i.gst, 0));
            return (
              <p key={rate} className="mt-1">
                {rate}% on {formatMoney(items.reduce((n, i) => n + i.taxable, 0))}
                {rate > 0 && <><br />CGST {rate / 2}%: {formatMoney(cgst)}<br />SGST {rate / 2}%: {formatMoney(sgst)}</>}
              </p>
            );
          })}
        </div>
        <div className="text-right">
          <p>Total {moneyInput(s.gross)}</p>
          {s.discount > 0 && <p>Discount {moneyInput(-s.discount)}</p>}
          {s.roundOff !== 0 && <p>Round off {moneyInput(s.roundOff)}</p>}
          <p className="mt-1 text-3xl leading-tight font-bold">{formatMoney(s.total)}</p>
          <p>{s.method === "DUE" ? "To be paid later" : { CASH: "Paid in cash", UPI: "Paid by UPI", CARD: "Paid by card" }[s.method]}</p>
          {s.refunded > 0 && <p>Returned later: {formatMoney(s.refunded)}</p>}
        </div>
      </div>
      <div className="mt-16 flex items-end justify-between gap-8">
        <p className="max-w-[28ch]">Ask the pharmacist how to take your medicine.</p>
        <p className="min-w-44 border-t border-black pt-1 text-center">Pharmacist’s signature</p>
      </div>
    </main>
  );
}
