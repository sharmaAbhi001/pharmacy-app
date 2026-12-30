import type { Metadata } from "next";
import Link from "next/link";
import { PageBody } from "@/components/admin/page-body";
import { LinkButton } from "@/components/ui/button";
import { Pager, pageNumber } from "@/components/ui/pager";
import { requireUser } from "@/server/auth/current-user";
import { getMedicine } from "@/server/medicines/service";
import { orNotFound } from "@/server/or-not-found";
import { listBatches, type BatchTab } from "@/server/stock/service";
import { BatchTable } from "./batch-table";

export const metadata: Metadata = { title: "Stock by batch" };

const TABS: Record<BatchTab, string> = { all: "All batches", soon: "Expires soon", expired: "Expired" };

export default function StockPage({ searchParams }: PageProps<"/admin/stock">) {
  return (
    <PageBody title="Stock by batch" actions={<LinkButton href="/admin/purchases/new">New purchase</LinkButton>}>
      <Stock searchParams={searchParams} />
    </PageBody>
  );
}

async function Stock({ searchParams }: Pick<PageProps<"/admin/stock">, "searchParams">) {
  const user = await requireUser();
  const params = await searchParams;
  const tab = (Object.keys(TABS).find((k) => k === params.tab) ?? "all") as BatchTab;
  const medicineId = typeof params.medicine === "string" ? params.medicine : undefined;
  const medicine = medicineId ? await orNotFound(getMedicine(user, medicineId)) : null;
  const { rows, counts, page, pages } = await listBatches(user, { tab, medicineId, page: pageNumber(params.page) });

  return (
    <>
      <nav aria-label="Batches" className="mb-5 flex flex-wrap gap-2">
        {(Object.keys(TABS) as BatchTab[]).map((key) => {
          const active = !medicine && key === tab;
          return (
            <Link
              key={key}
              href={`/admin/stock?tab=${key}`}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-[7px] border-[1.5px] border-leaf px-4 font-semibold ${active ? "bg-leaf text-white" : "bg-white text-leaf"}`}
            >
              {TABS[key]} ({counts[key]})
            </Link>
          );
        })}
      </nav>
      {medicine && <p className="mb-4 text-lg font-semibold">Every batch of {medicine.brand}</p>}
      {rows.length === 0 ? (
        <p className="border-t border-line py-5 text-lg">
          {tab === "all" ? "No stock here yet. Add a purchase, or import your stock file." : "No batches here."}
        </p>
      ) : (
        <BatchTable rows={rows} canAdjust={user.role === "OWNER"} />
      )}
      {tab === "expired" && rows.length > 0 && (
        <p className="mt-4 text-muted">These batches cannot be billed, and the website does not count them.</p>
      )}
      <Pager page={page} pages={pages} path="/admin/stock" query={{ tab, medicine: medicineId }} />
    </>
  );
}
