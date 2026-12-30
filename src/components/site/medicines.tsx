import Form from "next/form";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { MedicineName } from "@/components/medicine-name";
import { Pager, pageNumber } from "@/components/ui/pager";
import { dayOf } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { CATEGORIES } from "@/lib/options";
import { longDay, pathOf, siteText, type Lang } from "@/lib/site-text";
import { getSite, searchPublic, type PublicShop } from "@/server/public/service";
import { mainButton, SiteBody, SiteShell, SiteTitle } from "./shell";
import { AutoSubmit } from "./auto-submit";
import { SearchBox } from "./search-box";
import { StockLabel } from "./stock-label";

type Search = Promise<Record<string, string | string[] | undefined>>;

export async function MedicinesPage({ lang, searchParams }: { lang: Lang; searchParams: Search }) {
  const t = siteText[lang];
  const shop = await getSite();
  return (
    <SiteShell lang={lang} page="medicines" shop={shop}>
      {shop && (
        <SiteBody>
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
            <SiteTitle>{t.inStock}</SiteTitle>
            <p className="text-muted">{shop.updatedAt ? t.updated(longDay(lang, dayOf(new Date(shop.updatedAt)))) : t.notUpdated}</p>
          </div>
          <Suspense fallback={<p role="status" className="mt-8 text-lg text-muted">{t.loading}</p>}>
            <Results lang={lang} shop={shop} searchParams={searchParams} />
          </Suspense>
        </SiteBody>
      )}
    </SiteShell>
  );
}

async function Results({ lang, shop, searchParams }: { lang: Lang; shop: PublicShop; searchParams: Search }) {
  const t = siteText[lang];
  const params = await searchParams;
  // Stock is read for each visit, never while the page is being prepared in advance.
  await connection();
  const q = typeof params.q === "string" ? params.q.slice(0, 100) : "";
  const type = CATEGORIES.find((c) => c === params.type);
  const only = params.only === "1";
  const { rows, page, pages, how, salt } = await searchPublic(shop, { q, category: type, show: only ? "available" : "all", page: pageNumber(params.page) });
  const path = pathOf(lang, "medicines");
  const hospital = shop.showHospitalPrices;
  const hasPrice = rows.some((m) => m.mrp !== null);
  const box = "min-h-13 w-full rounded-[7px] border border-edge bg-white px-3.5 font-medium";
  return (
    <>
      {/* The key makes the form show the new search after the page changes. */}
      <Form key={`${q}|${type}|${only}`} action={path} className="mt-6 flex flex-wrap items-end gap-x-4 gap-y-3">
        <div className="relative flex grow-[3] basis-72 flex-col gap-1">
          <p aria-hidden="true" className="font-semibold">{t.searchLabel}</p>
          <SearchBox lang={lang} start={q} className={`${box} text-lg`} />
        </div>
        <button type="submit" className={`${mainButton} cursor-pointer max-sm:w-full`}>{t.search}</button>
        <AutoSubmit className="flex grow flex-wrap items-end gap-x-4 gap-y-3">
          <label className="flex grow basis-44 flex-col gap-1 font-semibold">
            {t.type}
            <select name="type" defaultValue={type ?? ""} className={box}>
              <option value="">{t.allTypes}</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{t.categoryNames[c] ?? c}</option>)}
            </select>
          </label>
          <label className="flex min-h-13 cursor-pointer items-center gap-2.5 font-semibold">
            <input type="checkbox" name="only" value="1" defaultChecked={only} className="size-[22px] accent-leaf" />
            {t.onlyAvailable}
          </label>
        </AutoSubmit>
      </Form>
      {rows.length > 0 && how !== "exact" && <p role="status" className="mt-6 rounded-xl bg-mist px-5 py-3.5 font-semibold">{t.guess[how](q, salt)}</p>}
      {!rows.length ? (
        <div className="py-8">
          <p className="text-xl font-semibold">{q || type || only ? t.noMatch : t.noMedicines}</p>
          {(q || type || only) && <p className="mt-2">{t.noMatchHelp}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
            {shop.phone && <a href={`tel:+91${shop.phone}`} className={mainButton}>{t.call}</a>}
            {(q || type || only) && <Link href={path} className="py-2.5 font-semibold text-leaf underline">{t.clearSearch}</Link>}
          </div>
        </div>
      ) : (
        <div className="table-box mt-6">
          <table className="table max-md:[&_td]:px-1.5 max-md:[&_th]:px-1.5">
            <thead>
              <tr>
                <th scope="col">{t.medicine}</th>
                <th scope="col" className="max-md:hidden">{t.maker}</th>
                <th scope="col" className="max-md:hidden">{t.pack}</th>
                {hospital && <th scope="col" className="num max-md:hidden">{t.ptr}</th>}
                {hasPrice && <th scope="col" className="num max-md:hidden">{hospital ? t.ptc : t.mrp}</th>}
                <th scope="col">{t.stock}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <th scope="row" className="font-normal">
                    <MedicineName brand={m.brand} detail={m.salt} needsPrescription={m.needsPrescription} prescriptionText={t.needsPrescription}>
                      <div className="text-[15px] leading-snug md:hidden">
                        {hospital && m.maker && <p>{m.maker}</p>}
                        <p>
                          {m.mrp !== null && `${formatMoney(m.mrp)}, `}
                          {t.packOf(m.unitsPerPack, m.unit)}
                        </p>
                        {m.ptr !== null && <p>{t.ptr}: {formatMoney(m.ptr)}</p>}
                      </div>
                    </MedicineName>
                  </th>
                  <td className="max-md:hidden">{m.maker}</td>
                  <td className="whitespace-nowrap max-md:hidden">{t.packOf(m.unitsPerPack, m.unit)}</td>
                  {hospital && <td className="num max-md:hidden">{m.ptr === null ? "" : formatMoney(m.ptr)}</td>}
                  {hasPrice && <td className="num max-md:hidden">{m.mrp === null ? "" : formatMoney(m.mrp)}</td>}
                  <td><StockLabel medicine={m} t={t} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={page} pages={pages} path={path} query={{ q, type, only: only ? "1" : undefined }} words={t.pager} />
      <p className="mt-6 max-w-[62ch] border-t border-line pt-4">{t.stockNote}</p>
    </>
  );
}
