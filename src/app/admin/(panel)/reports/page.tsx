import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { OwnerOnly, PageBody } from "@/components/admin/page-body";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { formatDay, formatMonth, isMonth, monthOf } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { requireUser } from "@/server/auth/current-user";
import { monthReport, prescriptionRegister, type GstRow } from "@/server/reports/service";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  return (
    <PageBody title="Reports">
      <Reports searchParams={searchParams} />
    </PageBody>
  );
}

const ROWS = 25;
const fileLink = "inline-flex min-h-12 items-center rounded-[7px] border-[1.5px] border-leaf bg-white px-5 font-semibold text-leaf hover:bg-mist";

async function Reports({ searchParams }: Pick<PageProps<"/admin/reports">, "searchParams">) {
  const user = await requireUser();
  if (user.role !== "OWNER") return <OwnerOnly />;
  const params = await searchParams;
  const now = monthOf(new Date());
  const month = typeof params.month === "string" && isMonth(params.month) ? params.month : now;
  const [r, register] = await Promise.all([monthReport(user, month), prescriptionRegister(user, month, ROWS)]);
  const profit: [string, number][] = [
    ["Sales before GST, after returns", r.salesBeforeGst],
    ...(r.roundOff ? ([["Round off", r.roundOff]] as [string, number][]) : []),
    ["Cost of medicines sold", -r.cost],
    ...(r.lost ? ([["Expired, damaged or missing stock", -r.lost]] as [string, number][]) : []),
  ];
  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <Form action="/admin/reports" className="flex flex-wrap items-end gap-3">
          <Field key={month} label="Month" name="month" type="month" max={now} defaultValue={month} />
          <Button type="submit">Show</Button>
        </Form>
        <a href={`/admin/reports/sales.csv?month=${month}`} className={fileLink}>Download for accountant</a>
      </div>
      <p className="mb-8 text-lg">
        <strong>{formatMonth(month)}: {r.bills === 1 ? "1 bill" : `${r.bills} bills`}, {formatMoney(r.billed)}.</strong>
        {r.refunded > 0 && ` Returned ${formatMoney(r.refunded)}.`}
      </p>
      <div className="grid items-start gap-10 2xl:grid-cols-[1fr_1.6fr]">
        <section className="min-w-0">
          <h2 className="mb-2 text-2xl font-bold">Gross profit</h2>
          <dl>
            {profit.map(([name, value]) => (
              <div key={name} className="flex justify-between gap-5 border-t border-line py-3"><dt>{name}</dt><dd className="whitespace-nowrap">{formatMoney(value)}</dd></div>
            ))}
            <div className="flex justify-between gap-5 border-t-2 border-ink py-3 text-xl font-bold"><dt>Gross profit</dt><dd className="whitespace-nowrap">{formatMoney(r.profit)}</dd></div>
          </dl>
          <p className="text-[15px] text-muted">Rent, salaries and other expenses are not included.</p>
        </section>
        <section className="min-w-0">
          <h2 className="mb-2 text-2xl font-bold">GST summary</h2>
          <div className="table-box">
            <table className="table min-w-[560px]">
              <thead>
                <tr>
                  <th scope="col">Type</th>
                  <th scope="col" className="num">Before GST</th>
                  <th scope="col" className="num">CGST</th>
                  <th scope="col" className="num">SGST</th>
                  <th scope="col" className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {r.saleRows.map((row) => <GstLine key={`s${row.rate}`} name="Sales" row={row} />)}
                {r.purchaseRows.map((row) => <GstLine key={`p${row.rate}`} name="Purchases" row={row} />)}
                {!r.saleRows.length && !r.purchaseRows.length && <tr><td colSpan={5}>No sales or purchases in this month.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="mt-3">
            <strong>{r.gstToPay >= 0 ? `GST to pay: ${formatMoney(r.gstToPay)}.` : `Extra GST paid on purchases: ${formatMoney(-r.gstToPay)}.`}</strong>{" "}
            Sales are after returns. All bills are counted as sales inside the state. Ask your accountant to check this before you file.
          </p>
        </section>
      </div>
      <section className="mt-12">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">Prescription register</h2>
          <a href={`/admin/reports/prescriptions.csv?month=${month}`} className={fileLink}>Download register</a>
        </div>
        {!register.length ? (
          <p className="border-t border-line py-4">No prescription medicines were sold in this month.</p>
        ) : (
          <div className="table-box">
            <table className="table min-w-[760px]">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Bill</th>
                  <th scope="col">Patient</th>
                  <th scope="col">Doctor</th>
                  <th scope="col">Medicine and batch</th>
                  <th scope="col" className="num">Quantity</th>
                </tr>
              </thead>
              <tbody>
                {register.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap">{formatDay(e.date)}</td>
                    <td>{e.bill}</td>
                    <td>{e.patient}</td>
                    <td>{e.doctor}</td>
                    <td>{e.medicine}, {e.batch}</td>
                    <td className="num">{e.qty}{e.returned > 0 && <span className="block text-[15px] text-danger">{e.returned} returned</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {register.length >= ROWS && <p className="mt-3 text-muted">Showing the newest {ROWS} bills. <Link href={`/admin/reports/prescriptions.csv?month=${month}`} prefetch={false} className="text-leaf underline">Download the full register</Link></p>}
      </section>
    </>
  );
}

const GstLine = ({ name, row }: { name: string; row: GstRow }) => (
  <tr>
    <th scope="row">{name} at {row.rate ? `${row.rate}%` : "nil"}</th>
    <td className="num">{formatMoney(row.taxable)}</td>
    <td className="num">{formatMoney(row.cgst)}</td>
    <td className="num">{formatMoney(row.sgst)}</td>
    <td className="num">{formatMoney(row.total)}</td>
  </tr>
);
