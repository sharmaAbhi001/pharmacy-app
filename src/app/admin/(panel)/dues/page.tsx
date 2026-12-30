import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/button";
import { PageBody } from "@/components/admin/page-body";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { requireUser } from "@/server/auth/current-user";
import { listDues, type PartyRow } from "@/server/dues/service";

export const metadata: Metadata = { title: "Dues" };

export default function DuesPage() {
  return (
    <PageBody title="Dues">
      <Dues />
    </PageBody>
  );
}

async function Dues() {
  const user = await requireUser();
  const [customers, suppliers] = await Promise.all([listDues(user, "CUSTOMER"), listDues(user, "SUPPLIER")]);
  return (
    <div className="grid items-start gap-10 2xl:grid-cols-2">
      <DueList title="Customers owe you" empty="No customer owes you anything." {...customers} />
      <DueList title="You owe suppliers" empty="You owe nothing to suppliers." {...suppliers} />
    </div>
  );
}

function DueList({ title, empty, parties, total }: { title: string; empty: string; parties: PartyRow[]; total: number }) {
  return (
    <section className="min-w-0">
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-2xl font-bold">{title}</h2>
        {total > 0 && <strong className="text-xl">{formatMoney(total)}</strong>}
      </div>
      {!parties.length ? (
        <p className="border-t border-line py-4">{empty}</p>
      ) : (
        <div className="table-box">
          <table className="table min-w-[480px]">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Since</th>
                <th scope="col" className="num">Amount</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {parties.map((p) => (
                <tr key={p.id}>
                  <th scope="row">
                    {p.name}
                    {p.phone && <span className="block text-[15px] font-normal text-muted">{p.phone}</span>}
                  </th>
                  <td className="whitespace-nowrap">{p.since ? formatDate(p.since) : ""}</td>
                  <td className="num font-semibold">
                    {formatMoney(Math.abs(p.balance))}
                    {p.balance < 0 && <span className="block text-[15px] font-normal text-muted">{p.kind === "CUSTOMER" ? "You owe them" : "They owe you"}</span>}
                  </td>
                  <td className="num">
                    <LinkButton look="secondary" href={`/admin/dues/${p.id}`} aria-label={`Open the account of ${p.name}`}>
                      Open
                    </LinkButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
