import Form from "next/form";
import Link from "next/link";
import { MedicineName } from "@/components/medicine-name";
import { dayOf } from "@/lib/dates";
import { longDay, pathOf, siteText, type Lang } from "@/lib/site-text";
import { getPopular, getSite, type PublicShop } from "@/server/public/service";
import { siteUrl } from "@/server/site-url";
import { addressOf, licencesOf, lineButton, mainButton, mapLink, pad, SiteShell, wide } from "./shell";
import { SearchBox } from "./search-box";
import { StockLabel } from "./stock-label";

export async function HomePage({ lang }: { lang: Lang }) {
  const t = siteText[lang];
  const [shop, popular] = await Promise.all([getSite(), getPopular()]);
  return (
    <SiteShell lang={lang} page="" shop={shop}>
      {shop && (
        <>
          <SearchData shop={shop} />
          <section className={`bg-leaf py-10 text-white sm:py-16 ${pad}`}>
            <div className={`${wide} flex flex-wrap items-center gap-x-16 gap-y-10`}>
              <div className="min-w-0 grow basis-[480px] max-sm:basis-full">
                <h1 className="max-w-[12em] text-[clamp(38px,5.4vw,66px)] leading-[1.06] [[lang=hi]_&]:leading-[1.25] font-bold tracking-tight text-balance">{t.heroTitle}</h1>
                <Form action={pathOf(lang, "medicines")} className="relative mt-7 flex flex-wrap gap-2.5 rounded-xl bg-white p-2.5">
                  <div className="grow basis-60 px-2.5 py-1">
                    <p aria-hidden="true" className="pb-1 text-[15px] leading-tight text-muted">{t.searchLabel}</p>
                    <SearchBox lang={lang} className="w-full bg-transparent text-xl font-medium text-ink outline-offset-2" />
                  </div>
                  <button type="submit" className="min-h-14 cursor-pointer rounded-[7px] bg-[#f2b632] px-7 text-lg font-bold text-[#2b1f00] hover:bg-[#ffc94f] max-sm:w-full">
                    {t.search}
                  </button>
                </Form>
                <p className="mt-4 text-[#d6e8df]">{shop.updatedAt ? t.updated(longDay(lang, dayOf(new Date(shop.updatedAt)))) : t.notUpdated}</p>
              </div>
              <div className="flex max-w-[400px] items-center gap-6">
                <BigStrip />
                <p className="text-xl leading-snug font-medium">{t.redLine}</p>
              </div>
            </div>
          </section>
          <section className={`py-10 sm:py-16 ${pad}`}>
            <div className={`${wide} grid gap-x-16 gap-y-12 lg:grid-cols-[1.5fr_1fr]`}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-5">
                  <h2 className="text-[32px] leading-tight font-bold tracking-tight">{t.oftenAsked}</h2>
                  <Link href={pathOf(lang, "medicines")} className="py-2 font-semibold text-leaf underline">{t.seeAll}</Link>
                </div>
                <ul className="mt-3">
                  {popular.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-4 border-t border-line py-3.5">
                      <MedicineName brand={m.brand} detail={m.salt} needsPrescription={m.needsPrescription} prescriptionText={t.needsPrescription} />
                      <StockLabel medicine={m} t={t} />
                    </li>
                  ))}
                </ul>
                {!popular.length && <p className="border-t border-line py-4">{t.noMedicines}</p>}
              </div>
              <div className="flex min-w-0 flex-col gap-7">
                <div>
                  <h2 className="mb-2.5 text-[32px] leading-tight font-bold tracking-tight">{t.visit}</h2>
                  <p>{addressOf(shop) || t.soon}</p>
                  {shop.hoursWeek && <p className="mt-3">{t.weekdays}: {shop.hoursWeek}<br />{t.sunday}: {shop.hoursSunday || t.closed}</p>}
                </div>
                <div className="flex flex-wrap gap-2.5 *:grow">
                  {shop.phone && <a href={`tel:+91${shop.phone}`} className={mainButton}>{t.call}</a>}
                  {shop.address && <a href={mapLink(shop)} target="_blank" rel="noopener noreferrer" className={lineButton}>{t.directions}</a>}
                </div>
                {licencesOf(shop) && (
                  <div className="rounded-xl bg-mist px-6 py-5">
                    <h3 className="mb-1 text-xl font-bold">{t.licensed}</h3>
                    <p className="break-words">
                      {licencesOf(shop)}
                      {shop.pharmacists.length > 0 && <><br />{t.pharmacist}: {shop.pharmacists.map((p) => p.name).join(", ")}</>}
                    </p>
                    <Link href={pathOf(lang, "licence")} className="inline-block pt-2.5 pb-1 font-semibold text-leaf underline">{t.viewLicence}</Link>
                  </div>
                )}
              </div>
            </div>
          </section>
        </>
      )}
    </SiteShell>
  );
}

function BigStrip() {
  const rows = [36, 100, 163, 226, 292];
  return (
    <svg viewBox="0 0 200 330" aria-hidden="true" className="h-auto w-[46%] shrink-0">
      <rect x="2" y="2" width="196" height="326" rx="14" fill="#dce6e1" />
      <path d="M2 68h196M2 131h196M2 194h196M2 257h196" stroke="#a9bdb3" strokeWidth="1.5" strokeDasharray="4 5" />
      <rect x="16" y="2" width="9" height="326" fill="#c4232b" />
      {rows.flatMap((y) => [75, 147].map((x) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="23" fill="#ffffff" stroke="#b4c6bd" strokeWidth="3" />
          <path d={`M${x - 15} ${y}h30`} stroke="#d3ded8" strokeWidth="3" />
        </g>
      )))}
    </svg>
  );
}

// Tells Google that this is a pharmacy, with its address and phone.
function SearchData({ shop }: { shop: PublicShop }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Pharmacy",
    name: shop.name,
    url: siteUrl() ?? undefined,
    telephone: shop.phone ? `+91${shop.phone}` : undefined,
    address: shop.address
      ? { "@type": "PostalAddress", streetAddress: shop.address, addressLocality: shop.city, postalCode: shop.pincode, addressCountry: "IN" }
      : undefined,
  };
  // "<" is written as a code, so a shop name can never close the script tag.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
