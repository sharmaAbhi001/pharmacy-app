import Link from "next/link";
import { dayOf } from "@/lib/dates";
import { longDay, pathOf, siteText, type Lang } from "@/lib/site-text";
import { getSite } from "@/server/public/service";
import { addressOf, Details, SiteBody, SiteShell, SiteTitle } from "./shell";

export async function LicencePage({ lang }: { lang: Lang }) {
  const t = siteText[lang];
  const shop = await getSite();
  return (
    <SiteShell lang={lang} page="licence" shop={shop}>
      {shop && (
        <SiteBody>
          <SiteTitle>{t.licencePage}</SiteTitle>
          <p className="mt-3.5 max-w-[60ch] text-[19px]">{t.licenceIntro}</p>
          <div className="mt-10 grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1.4fr_1fr]">
            <section className="min-w-0">
              <h2 className="mb-3.5 text-2xl font-bold">{t.drugLicence}</h2>
              <Details
                rows={[
                  [t.pharmacyName, shop.name],
                  [t.holder, shop.licenceHolder],
                  [t.form20, shop.form20],
                  [t.form21, shop.form21],
                  [t.validUntil, shop.licenceValidTill && longDay(lang, shop.licenceValidTill)],
                  [t.licensedAddress, addressOf(shop)],
                ]}
              />
            </section>
            <section className="min-w-0 rounded-xl bg-mist p-6">
              <h2 className="mb-4 text-2xl font-bold">{t.pharmacist}</h2>
              {!shop.pharmacists.length && <p>{t.noPharmacist}</p>}
              <ul className="flex flex-col gap-7">
                {shop.pharmacists.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-end gap-5">
                    {p.photo && (
                      // eslint-disable-next-line @next/next/no-img-element -- already small, and served from the database
                      <img src={p.photo} alt={t.photoOf(p.name)} width={144} height={180} className="aspect-[4/5] w-36 rounded-lg object-cover" />
                    )}
                    <div className="min-w-0 grow basis-36">
                      <p className="text-[26px] leading-tight font-bold">{p.name}</p>
                      <p className="mt-1">{t.registered}</p>
                      <p className="mt-3 text-muted">{t.regNumber}</p>
                      <p className="text-xl font-bold break-words">{p.regNumber}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
          <section className="mt-12">
            <h2 className="text-2xl font-bold">{t.stockUpdates}</h2>
            <p className="mt-1.5">{t.weekly} {shop.updatedAt && t.updated(longDay(lang, dayOf(new Date(shop.updatedAt))))}</p>
            <Link href={pathOf(lang, "medicines")} className="inline-block py-2.5 font-semibold text-leaf underline">{t.seeAll}</Link>
          </section>
        </SiteBody>
      )}
    </SiteShell>
  );
}
