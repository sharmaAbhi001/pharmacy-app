import type { Metadata } from "next";
import { PageBody } from "@/components/admin/page-body";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { requireUser } from "@/server/auth/current-user";
import { getAccount } from "@/server/dues/service";
import { orNotFound } from "@/server/or-not-found";
import { PaymentForm } from "./payment-form";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage({ params }: PageProps<"/admin/dues/[id]">) {
  return (
    <PageBody title="Account">
      <Account params={params} />
    </PageBody>
  );
}

async function Account({ params }: Pick<PageProps<"/admin/dues/[id]">, "params">) {
  const user = await requireUser();
  const account = await orNotFound(getAccount(user, (await params).id));
  const isCustomer = account.kind === "CUSTOMER";
  const canPay = isCustomer || user.role === "OWNER";
  return (
    <div className="flex flex-col items-start gap-8 xl:flex-row">
      <section className="w-full min-w-0 grow">
        <p className="text-2xl font-bold">{account.name}</p>
        {account.phone && <p className="text-muted">{account.phone}</p>}
        <p className="mt-2 mb-6 text-xl">
          {account.balance === 0
            ? "Nothing is due."
            : `${(account.balance > 0) === isCustomer ? "They owe you" : "You owe them"} ${formatMoney(Math.abs(account.balance))}`}
        </p>
        <h2 className="mb-2 text-2xl font-bold">History</h2>
        <ul>
          {account.entries.map((e) => (
            <li key={e.id} className="flex justify-between gap-5 border-t border-line py-3">
              <span>
                {e.label}
                <span className="block text-[15px] text-muted">{formatDate(e.at)}</span>
              </span>
              <strong className={`whitespace-nowrap ${e.amount < 0 ? "text-leaf" : ""}`}>
                {e.amount > 0 ? "+" : ""}
                {formatMoney(e.amount)}
              </strong>
            </li>
          ))}
        </ul>
        {!account.entries.length && <p className="border-t border-line py-3">No entries yet.</p>}
      </section>
      {account.balance > 0 && canPay && <PaymentForm id={account.id} due={account.balance} isCustomer={isCustomer} />}
    </div>
  );
}
