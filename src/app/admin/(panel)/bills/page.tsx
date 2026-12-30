import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { PageBody } from "@/components/admin/page-body";
import { Button, LinkButton } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { Pager, pageNumber } from "@/components/ui/pager";
import { dayOf, formatDate, formatDay, formatTime, isDay } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { PAY_METHODS } from "@/lib/options";
import { requireUser } from "@/server/auth/current-user";
import { daySummary, listSales } from "@/server/billing/service";

export const metadata: Metadata = { title: "Bills" };

export default function BillsPage({ searchParams }: PageProps<"/admin/bills">) {
  return (
    <PageBody title="Bills" actions={<LinkButton href="/admin/billing">Sell medicine</LinkButton>}>
      <Bills searchParams={searchParams} />
    </PageBody>
  );
}

async function Bills({ searchParams }: Pick<PageProps<"/admin/bills">, "searchParams">) {
  const user = await requireUser();
  const params = await searchParams;
  const today = dayOf(new Date());
  const day = typeof params.day === "string" && isDay(params.day) ? params.day : today;
  const q = typeof params.q === "string" ? params.q : "";
  const [{ rows, page, pages }, sum] = await Promise.all([
    listSales(user, { day, q, page: pageNumber(params.page) }),
    daySummary(user, day),
  ]);
  return (
    <>
      {!q && (
        <p className="mb-5 text-lg">
          <strong>
            {sum.count === 1 ? "1 bill" : `${sum.count} bills`} {day === today ? "today" : `on ${formatDay(day)}`}, {formatMoney(sum.total)}.
          </strong>{" "}
          {sum.byMethod.map((m) => `${PAY_METHODS[m.method]} ${formatMoney(m.total)}`).join(", ")}
          {sum.byMethod.length > 0 && ". "}
          {sum.refunds > 0 && `Returned ${formatMoney(sum.refunds)}.`}
        </p>
      )}
      <Form action="/admin/bills" className="mb-5 flex flex-wrap items-end gap-3">
        <Field key={q} label="Search every bill" name="q" type="search" defaultValue={q} placeholder="Bill number, name or phone" className="grow basis-64" />
        <Field key={day} label="Or choose a day" name="day" type="date" max={today} defaultValue={day} className="basis-44" />
        <Button type="submit">Show</Button>
      </Form>
      {!rows.length ? (
        <p className="border-t border-line py-5 text-lg">{q ? "No bill matches this search." : "No bills on this day."}</p>
      ) : (
        <div className="table-box">
          <table className="table min-w-[640px]">
            <thead>
              <tr>
                <th scope="col">Bill</th>
                <th scope="col">Customer</th>
                <th scope="col">Payment</th>
                <th scope="col" className="num">Amount</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <th scope="row">
                    <Link href={`/admin/bills/${s.id}`} className="inline-block py-2 text-leaf underline">{s.number}</Link>
                  </th>
                  <td>
                    <p className="font-semibold leading-snug">{s.customer}</p>
                    <p className="text-[15px] text-muted">{q ? `${formatDate(s.at)}, ` : ""}{formatTime(s.at)}</p>
                  </td>
                  <td><Chip look={s.method === "DUE" ? "warn" : "ok"}>{PAY_METHODS[s.method]}</Chip></td>
                  <td className="num">
                    <p className="font-semibold">{formatMoney(s.total)}</p>
                    {s.refunded > 0 && <p className="text-[15px] text-danger">Returned {formatMoney(s.refunded)}</p>}
                  </td>
                  <td>
                    <div className="flex justify-end gap-2">
                      <a href={`/admin/print/${s.id}`} target="_blank" aria-label={`Print bill ${s.number}`} className="inline-flex min-h-11 items-center rounded-[7px] border-[1.5px] border-leaf px-4 font-semibold text-leaf">Print</a>
                      <LinkButton look="secondary" href={`/admin/bills/${s.id}`} aria-label={`Open bill ${s.number}`} className="min-h-11">Open</LinkButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={page} pages={pages} path="/admin/bills" query={q ? { q } : { day }} />
    </>
  );
}
