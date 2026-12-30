import type { Metadata } from "next";
import Link from "next/link";
import { PageBody } from "@/components/admin/page-body";
import { Button, LinkButton } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { formatDate, formatDay, formatExpiry } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { requireUser } from "@/server/auth/current-user";
import { getDashboard } from "@/server/dashboard";
import { confirmUnchanged } from "./stock/actions";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <PageBody
      title="Dashboard"
      actions={
        <>
          <LinkButton look="secondary" href="/admin/purchases/new">New purchase</LinkButton>
          <LinkButton href="/admin/billing">New bill</LinkButton>
        </>
      }
    >
      <Dashboard />
    </PageBody>
  );
}

const link = "py-2 font-semibold text-leaf underline";

async function Dashboard() {
  const user = await requireUser();
  const d = await getDashboard(user);
  const isOwner = user.role === "OWNER";
  return (
    <>
      <p className="mb-5 text-lg">
        <strong>{d.today.count === 1 ? "1 bill" : `${d.today.count} bills`} today, {formatMoney(d.today.total)}.</strong>{" "}
        {d.customersOwe > 0 && <>Customers owe you {formatMoney(d.customersOwe)}. <Link href="/admin/dues" className="text-leaf underline">See dues</Link></>}
      </p>
      {d.licenceExpired && (
        <p role="alert" className="mb-5 rounded-xl bg-danger-bg px-5 py-3.5 font-semibold text-danger">
          The drug licence date in the app passed on {formatDay(d.licenceValidTill)}. Renew it, or correct the date in Shop and licence.
        </p>
      )}
      <section className="flex flex-wrap items-center gap-x-12 gap-y-5 rounded-xl bg-mist p-6 sm:p-7">
        <div className="grow basis-72">
          <h2 className="text-[28px] leading-tight font-bold tracking-tight">{d.isFresh ? "Stock is up to date" : d.updated ? "Update your stock this week" : "Add your stock"}</h2>
          <p className="mt-1.5">
            {d.updated && d.nextUpdate
              ? d.isFresh
                ? `Last updated on ${formatDate(d.updated)}. If nothing changes, confirm again by ${formatDate(d.nextUpdate)}.`
                : `Last updated on ${formatDate(d.updated)}. The website must be updated every week.`
              : isOwner ? "Import your stock file to add every medicine at once." : "Ask the owner to import the stock file."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {isOwner && <LinkButton href="/admin/import">Import stock file</LinkButton>}
          {d.updated && (
            <form action={confirmUnchanged}>
              <Button type="submit" look="secondary">Stock is unchanged</Button>
            </form>
          )}
        </div>
      </section>
      <div className="mt-9 grid items-start gap-x-11 gap-y-9 xl:grid-cols-[1.6fr_1fr]">
        <div className="flex min-w-0 flex-col gap-9">
          <section>
            <Heading title="Low or out of stock" href="/admin/medicines?show=low" more={d.lowCount > d.low.length ? `See all ${d.lowCount}` : "See list"} />
            {!d.low.length ? <Nothing>Nothing is running low.</Nothing> : (
              <SmallTable heads={["Medicine", "Quantity", "Status"]}>
                {d.low.map((m) => (
                  <tr key={m.id}>
                    <th scope="row">{m.brand}</th>
                    <td>{m.quantity}</td>
                    <td>{m.quantity ? <Chip look="warn">Few left</Chip> : <Chip look="danger">Out of stock</Chip>}</td>
                  </tr>
                ))}
              </SmallTable>
            )}
          </section>
          <section>
            <Heading title="Expired or expiring soon" href="/admin/stock?tab=soon" more="See stock by batch" />
            {!d.expiring.length ? <Nothing>Nothing expires in the next 3 months.</Nothing> : (
              <SmallTable heads={["Medicine and batch", "Quantity", "Expiry"]}>
                {d.expiring.map((b) => (
                  <tr key={b.id}>
                    <th scope="row">{b.brand}, {b.batchNo}</th>
                    <td>{b.quantity}</td>
                    <td><Chip look={b.status === "expired" ? "danger" : "warn"}>{b.status === "expired" ? "Expired" : formatExpiry(b.expiry)}</Chip></td>
                  </tr>
                ))}
              </SmallTable>
            )}
          </section>
        </div>
        <div className="flex min-w-0 flex-col gap-9">
          <section>
            <h2 className="mb-2 text-2xl font-bold">Required on the website</h2>
            <ul>
              {d.required.map((r) => (
                <li key={r.name} className="flex min-h-13 items-center justify-between gap-3 border-t border-line py-2">
                  {isOwner && !r.ok ? <Link href={r.href} className="py-1.5 text-leaf underline">{r.name}</Link> : <span>{r.name}</span>}
                  {r.ok ? <Chip look="ok">{r.name === "Weekly stock" ? "Up to date" : "Added"}</Chip> : <Chip look="danger">Missing</Chip>}
                </li>
              ))}
            </ul>
          </section>
          {d.checks.length > 0 && (
            <section>
              <h2 className="mb-2 text-2xl font-bold">Stock checks</h2>
              <ul>
                {d.checks.map((c) => (
                  <li key={c.id} className="border-t border-line py-2.5">
                    {c.text}
                    <span className="block text-[15px] text-muted">{formatDate(c.at)}, {c.by}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

const Heading = ({ title, href, more }: { title: string; href: string; more: string }) => (
  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
    <h2 className="text-2xl font-bold">{title}</h2>
    <Link href={href} className={link}>{more}</Link>
  </div>
);
const Nothing = ({ children }: { children: React.ReactNode }) => <p className="border-t border-line py-4">{children}</p>;
const SmallTable = ({ heads, children }: { heads: string[]; children: React.ReactNode }) => (
  <div className="table-box">
    <table className="table min-w-[420px] table-fixed">
      <thead>
        <tr>{heads.map((h, i) => <th key={h} scope="col" className={i ? "w-[26%]" : ""}>{h}</th>)}</tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);
