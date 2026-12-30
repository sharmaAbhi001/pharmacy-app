import Link from "next/link";
import { dayOf } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { longDay, pathOf, siteText, type Lang } from "@/lib/site-text";
import { getCategories, getPopular, getSite, type PublicMedicine, type PublicShop } from "@/server/public/service";
import { siteUrl } from "@/server/site-url";
import { HeroArt, ProductArt } from "./product-art";
import { addressOf, licencesOf, mapLink, pad, SiteShell, wide } from "./shell";
import { StockLabel } from "./stock-label";

export async function HomePage({ lang }: { lang: Lang }) {
  const t = siteText[lang];
  const [shop, popular, categories] = await Promise.all([getSite(), getPopular(), getCategories()]);
  return (
    <SiteShell lang={lang} page="" shop={shop}>
      {shop && (
        <div className={`${pad} pt-4 pb-14 sm:pt-6 sm:pb-20`}>
          <SearchData shop={shop} />
          <div className={`${wide} flex flex-col gap-12 sm:gap-16`}>
            <Hero shop={shop} lang={lang} />

            {categories.length > 1 && (
              <section>
                <h2 className={heading}>{t.categories}</h2>
                <ul className="mt-5 grid grid-cols-3 gap-3 sm:gap-4 lg:grid-cols-6">
                  {categories.map((c) => (
                    <li key={c.name}>
                      <Link href={`${pathOf(lang, "medicines")}?type=${encodeURIComponent(c.name)}`} className="group block text-center no-underline">
                        <span className="flex aspect-square items-center justify-center rounded-2xl bg-mist group-hover:bg-tile">
                          <ProductArt category={c.name} className="w-[86%]" />
                        </span>
                        <span className="mt-2.5 block leading-tight font-semibold">{t.categoryNames[c.name] ?? c.name}</span>
                        <span className="text-[15px] text-muted">{t.countOf(c.count)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section>
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h2 className={heading}>{t.oftenAsked}</h2>
                <Link href={pathOf(lang, "medicines")} className="py-2 font-semibold text-leaf underline">{t.seeAll}</Link>
              </div>
              {popular.length ? (
                <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
                  {popular.map((m) => <Product key={m.id} medicine={m} shop={shop} lang={lang} />)}
                </ul>
              ) : (
                <p className="mt-4">{t.noMedicines}</p>
              )}
            </section>

            <section className="grid gap-4 lg:grid-cols-3">
              <Card title={t.cards.adviceTitle} text={t.cards.advice} look="bg-tile">
                {shop.phone && <a href={`tel:+91${shop.phone}`} className={cardButton}>{t.call}</a>}
                {!shop.phone && shop.whatsapp && <a href={chat(shop.whatsapp)} {...out} className={cardButton}>{t.whatsapp}</a>}
              </Card>
              <Card title={t.cards.redTitle} text={t.cards.red} look="bg-danger-bg" art={<ProductArt category="Tablets" needsPrescription className="w-36 shrink-0 sm:w-40" />} />
              <Card title={t.cards.visitTitle} text={[addressOf(shop) || t.soon, shop.hoursWeek && `${t.weekdays}: ${shop.hoursWeek}`, shop.hoursWeek && `${t.sunday}: ${shop.hoursSunday || t.closed}`].filter(Boolean).join("\n")} look="bg-mist">
                {shop.address && <a href={mapLink(shop)} {...out} className={cardButton}>{t.directions}</a>}
              </Card>
            </section>

            {licencesOf(shop) && (
              <section className="grid items-center gap-x-14 gap-y-7 rounded-3xl bg-leaf p-6 text-white sm:p-10 lg:grid-cols-[auto_1fr]">
                {shop.pharmacists.some((p) => p.photo) && (
                  <div className="flex gap-4">
                    {shop.pharmacists.filter((p) => p.photo).slice(0, 2).map((p) => (
                      // eslint-disable-next-line @next/next/no-img-element -- already small, and served from the database
                      <img key={p.id} src={p.photo!} alt={t.photoOf(p.name)} width={200} height={250} className="aspect-[4/5] w-36 rounded-2xl object-cover sm:w-48" />
                    ))}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className={heading}>{t.licensed}</h2>
                  <dl className="mt-4 grid gap-x-10 gap-y-4 sm:grid-cols-2">
                    <div><dt className="text-leaf-soft">{t.drugLicence}</dt><dd className="text-xl font-semibold break-words">{licencesOf(shop)}</dd></div>
                    {shop.pharmacists.length > 0 && <div><dt className="text-leaf-soft">{t.pharmacist}</dt><dd className="text-xl font-semibold">{shop.pharmacists.map((p) => p.name).join(", ")}</dd></div>}
                  </dl>
                  <Link href={pathOf(lang, "licence")} className={`${accentButton} mt-6`}>{t.viewLicence}</Link>
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </SiteShell>
  );
}

const heading = "text-[clamp(26px,3.2vw,36px)] leading-tight font-bold tracking-tight text-balance";
const accentButton = "inline-flex min-h-13 items-center justify-center rounded-full bg-accent px-7 text-center text-lg font-bold text-on-accent no-underline hover:brightness-105";
const cardButton = "inline-flex min-h-12 items-center justify-center rounded-full bg-leaf px-6 text-center font-semibold text-white no-underline hover:bg-leaf-dark";
const out = { target: "_blank", rel: "noopener noreferrer" };
const chat = (number: string, text?: string) => `https://wa.me/91${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

function Hero({ shop, lang }: { shop: PublicShop; lang: Lang }) {
  const t = siteText[lang];
  const { design } = shop;
  const own = lang === "hi" ? { title: design.heroTitleHi, text: design.heroTextHi } : { title: design.heroTitle, text: design.heroText };
  return (
    <section className="grid overflow-hidden rounded-3xl bg-leaf text-white md:grid-cols-[1.1fr_1fr]">
      <div className="flex flex-col items-start justify-center p-6 sm:p-10 lg:py-16 lg:pl-14">
        <h1 className="text-[clamp(34px,4.6vw,58px)] leading-[1.08] font-bold tracking-tight text-balance [[lang=hi]_&]:leading-[1.25]">{own.title || t.heroTitle}</h1>
        <p className="mt-4 max-w-[42ch] text-[19px] text-leaf-soft">{own.text || t.heroText}</p>
        <Link href={pathOf(lang, "medicines")} className={`${accentButton} mt-7`}>{t.seeAll}</Link>
        <p className="mt-5 text-leaf-soft">{shop.updatedAt ? t.updated(longDay(lang, dayOf(new Date(shop.updatedAt)))) : t.notUpdated}</p>
      </div>
      {design.hero ? (
        // eslint-disable-next-line @next/next/no-img-element -- already small, and served from the database
        <img src={design.hero} alt="" fetchPriority="high" className="h-full max-h-[300px] w-full object-cover md:max-h-none md:min-h-[400px]" />
      ) : (
        <div className="flex items-end justify-center max-md:-mt-8 md:pr-4"><HeroArt className="h-auto w-full max-w-[640px]" /></div>
      )}
    </section>
  );
}

function Product({ medicine: m, shop, lang }: { medicine: PublicMedicine; shop: PublicShop; lang: Lang }) {
  const t = siteText[lang];
  const button = "mt-3 inline-flex min-h-11 items-center self-start rounded-full border-[1.5px] border-leaf px-4 font-semibold text-leaf no-underline hover:bg-mist";
  return (
    <li className="flex min-w-0 flex-col">
      <div className="relative flex aspect-[1/0.95] items-center justify-center rounded-2xl bg-mist">
        <span className="absolute top-2.5 left-2.5"><StockLabel medicine={m} t={t} /></span>
        <ProductArt category={m.category} needsPrescription={m.needsPrescription} className="mt-5 w-[82%]" />
      </div>
      {m.mrp !== null && (
        <p className="mt-3 text-xl leading-tight font-bold">
          {formatMoney(m.mrp)} <span className="text-[15px] font-normal text-muted">{t.packOf(m.unitsPerPack, m.unit)}</span>
        </p>
      )}
      <h3 className={`${m.mrp === null ? "mt-3" : "mt-1"} text-lg leading-snug font-semibold break-words`}>{m.brand}</h3>
      <p className="text-[15px] leading-snug break-words text-muted">{m.salt}</p>
      {m.needsPrescription && <p className="mt-1 text-[15px] leading-snug font-semibold text-danger">{t.needsPrescription}</p>}
      <div className="mt-auto flex">
        {shop.whatsapp ? (
          <a href={chat(shop.whatsapp, t.askText(m.brand))} {...out} aria-label={`${t.askFor}: ${m.brand}`} className={button}>{t.askFor}</a>
        ) : (
          <Link href={`${pathOf(lang, "medicines")}?q=${encodeURIComponent(m.brand)}`} aria-label={`${t.viewDetails}: ${m.brand}`} className={button}>{t.viewDetails}</Link>
        )}
      </div>
    </li>
  );
}

const Card = ({ title, text, look, art, children }: { title: string; text: string; look: string; art?: React.ReactNode; children?: React.ReactNode }) => (
  <div className={`flex min-h-52 items-center justify-between gap-4 rounded-3xl p-6 sm:p-7 ${look}`}>
    <div className="flex h-full min-w-0 flex-col items-start">
      <h3 className="text-2xl leading-tight font-bold">{title}</h3>
      <p className="mt-2 mb-5 whitespace-pre-line">{text}</p>
      {children && <div className="mt-auto">{children}</div>}
    </div>
    {art}
  </div>
);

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
