import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { PageBody } from "@/components/admin/page-body";
import { MedicineName } from "@/components/medicine-name";
import { Button, LinkButton } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { Pager, pageNumber } from "@/components/ui/pager";
import { Select } from "@/components/ui/select";
import { formatMoney } from "@/lib/money";
import { requireUser } from "@/server/auth/current-user";
import { searchMedicines, type MedicineFilter } from "@/server/medicines/service";

export const metadata: Metadata = { title: "Medicines" };

const SHOW = { all: "All medicines", available: "In stock", low: "Low or out of stock" };

export default function MedicinesPage({ searchParams }: PageProps<"/admin/medicines">) {
  return (
    <PageBody title="Medicines" actions={<LinkButton href="/admin/medicines/new">Add medicine</LinkButton>}>
      <Medicines searchParams={searchParams} />
    </PageBody>
  );
}

async function Medicines({ searchParams }: Pick<PageProps<"/admin/medicines">, "searchParams">) {
  const user = await requireUser();
  const params = await searchParams;
  const q = String(params.q ?? "");
  const show = (Object.keys(SHOW).find((k) => k === params.show) ?? "all") as NonNullable<MedicineFilter["show"]>;
  const { rows, total, page, pages } = await searchMedicines(user, { q, show, page: pageNumber(params.page) });
  return (
    <>
      <Form action="/admin/medicines" className="mb-5 flex flex-wrap items-end gap-3">
        <Field key={q} label="Search medicines" name="q" type="search" defaultValue={q} placeholder="Brand, salt or barcode" className="grow basis-64" />
        <Select label="Show" name="show" defaultValue={show} options={SHOW} className="basis-52" />
        <Button type="submit">Search</Button>
      </Form>
      {rows.length === 0 ? (
        <p className="border-t border-line py-5 text-lg">
          {q || show !== "all"
            ? "No medicine matches this search."
            : "No medicines yet. Add one, or import your stock file to add them all at once."}
        </p>
      ) : (
        <>
          <p className="mb-2 text-muted">{total === 1 ? "1 medicine" : `${total} medicines`}</p>
          <div className="table-box">
            <table className="table min-w-[680px]">
              <thead>
                <tr>
                  <th scope="col">Medicine</th>
                  <th scope="col">Rack</th>
                  <th scope="col" className="num">In stock</th>
                  <th scope="col" className="num">MRP per pack</th>
                  <th scope="col">Status</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id}>
                    <th scope="row" className="font-normal">
                      <MedicineName brand={m.brand} detail={m.salt} needsPrescription={m.needsPrescription} />
                    </th>
                    <td>{m.rack}</td>
                    <td className="num">
                      <Link href={`/admin/stock?medicine=${m.id}`} className="py-2 font-semibold text-leaf underline">
                        {m.quantity}
                      </Link>
                    </td>
                    <td className="num">{m.mrp === null ? "" : formatMoney(m.mrp)}</td>
                    <td>
                      {m.quantity === 0 ? <Chip look="danger">Out of stock</Chip> : m.quantity <= m.reorderLevel ? <Chip look="warn">Few left</Chip> : <Chip look="ok">In stock</Chip>}
                      {!m.isListed && <span className="mt-1 block text-[15px] text-muted">Not on website</span>}
                    </td>
                    <td className="num">
                      <LinkButton look="secondary" href={`/admin/medicines/${m.id}`} aria-label={`Edit ${m.brand}`}>
                        Edit
                      </LinkButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} pages={pages} path="/admin/medicines" query={{ q, show }} />
        </>
      )}
    </>
  );
}
