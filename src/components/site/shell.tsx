import Form from "next/form";
import Link from "next/link";
import { pathOf, siteText, type Lang, type SitePage } from "@/lib/site-text";
import type { PublicShop } from "@/server/public/service";
import { SearchBox } from "./search-box";

export const wide = "mx-auto w-full max-w-[1168px]";
export const pad = "px-4 sm:px-8 lg:px-14";
export const mainButton = "inline-flex min-h-13 items-center justify-center rounded-[7px] bg-leaf px-6 text-center text-lg font-semibold text-white no-underline hover:bg-leaf-dark";
export const lineButton = "inline-flex min-h-13 items-center justify-center rounded-[7px] border-[1.5px] border-leaf bg-white px-6 text-center text-lg font-semibold text-leaf no-underline hover:bg-mist";

export function addressOf(shop: PublicShop) {
  return [shop.address, [shop.city, shop.pincode].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}
export const licencesOf = (shop: PublicShop) => [shop.form20, shop.form21].filter(Boolean).join(", ");
export const showPhone = (phone: string) => phone.replace(/^(\d{5})(\d{5})$/, "$1 $2");
export const mapLink = (shop: PublicShop) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${shop.name}, ${addressOf(shop)}`)}`;

// The shop's own logo, or a plain cross in the shop's colours.
function ShopLogo({ shop }: { shop: PublicShop }) {
  if (shop.design.logo) {
    // eslint-disable-next-line @next/next/no-img-element -- already small, and served from the database
    return <img src={shop.design.logo} alt="" className="h-12 max-w-28 shrink-0 sm:max-w-36 rounded-lg bg-white object-contain p-1" />;
  }
  return (
    <svg width="40" height="40" viewBox="0 0 34 34" aria-hidden="true" className="shrink-0">
      <rect width="34" height="34" rx="9" fill="#ffffff" />
      <path d="M14 7h6v7h7v6h-7v7h-6v-7H7v-6h7z" fill="var(--color-leaf)" />
    </svg>
  );
}

export function SiteShell({ lang, page, shop, children }: { lang: Lang; page: SitePage; shop: PublicShop | null; children: React.ReactNode }) {
  const t = siteText[lang];
  if (!shop) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 p-6">
        <h1 className="text-4xl leading-tight font-bold tracking-tight">Our website is being set up</h1>
        <p className="text-lg">Medicine stock and licence details will be shown here soon.</p>
      </main>
    );
  }
  const other: Lang = lang === "en" ? "hi" : "en";
  const notice = lang === "hi" ? shop.design.noticeHi || shop.design.notice : shop.design.notice;
  const menu: [SitePage, string][] = [["", t.menu.home], ["medicines", t.menu.medicines], ["licence", t.menu.licence], ["contact", t.menu.contact]];
  return (
    <div lang={lang} className="flex min-h-dvh flex-col">
      {notice && <p className="bg-leaf-dark px-4 py-2 text-center text-[15px] font-medium text-white">{notice}</p>}
      <header className={`bg-leaf text-white ${pad}`}>
        <div className={`${wide} flex flex-wrap items-center gap-x-4 gap-y-3 py-3.5 md:gap-x-8`}>
          <Link href={pathOf(lang, "")} className="mr-auto flex min-w-0 items-center gap-3 text-[20px] max-md:flex-1 sm:text-[22px] leading-tight font-bold no-underline">
            <ShopLogo shop={shop} />
            <span className="min-w-0 break-words">{shop.name}</span>
          </Link>
          {page !== "medicines" && (
            <Form action={pathOf(lang, "medicines")} className="relative order-3 flex w-full items-center rounded-full bg-white py-1 pr-1 pl-5 md:order-none md:w-auto md:grow md:basis-80">
              <div className="grow">
                <SearchBox lang={lang} className="min-h-11 w-full bg-transparent text-lg font-medium rounded-full text-ink outline-offset-0" />
              </div>
              <button type="submit" className="min-h-11 shrink-0 cursor-pointer rounded-full bg-accent px-5 font-bold text-on-accent hover:brightness-105">{t.searchShort}</button>
            </Form>
          )}
          <Link href={pathOf(other, page)} lang={other} hrefLang={other} className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-white/60 px-4 font-semibold hover:bg-leaf-dark">
            {t.otherLang}
          </Link>
        </div>
      </header>
      <nav aria-label={lang === "hi" ? "मुख्य मेन्यू" : "Main menu"} className={`border-b border-line ${pad}`}>
        <div className={`${wide} flex gap-x-1 py-2 max-sm:justify-between sm:gap-x-2`}>
          {menu.map(([to, name]) => (
            <Link
              key={to}
              href={pathOf(lang, to)}
              aria-current={to === page ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full px-3 font-medium sm:px-5 ${to === page ? "bg-tile font-semibold text-leaf" : "hover:bg-mist"}`}
            >
              {name}
            </Link>
          ))}
        </div>
      </nav>
      <main className="grow">{children}</main>
      <footer className={`bg-ink py-8 text-leaf-soft ${pad}`}>
        <div className={`${wide} flex flex-wrap items-baseline gap-x-12 gap-y-4`}>
          <p className="grow basis-80">
            <strong className="text-[19px] text-white">{shop.name}</strong>
            {licencesOf(shop) && <><br />{t.drugLicence}: {licencesOf(shop)}</>}
          </p>
          <nav aria-label={lang === "hi" ? "नीचे के लिंक" : "More links"} className="flex flex-wrap gap-x-6 text-white">
            <Link href={pathOf(lang, "licence")} className="py-2.5 underline">{t.licencePage}</Link>
            <Link href={pathOf(lang, "privacy")} className="py-2.5 underline">{t.privacy}</Link>
            <Link href="/admin" prefetch={false} className="py-2.5 underline">{t.shopLogin}</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

// The frame for every page except the home page.
export function SiteBody({ children }: { children: React.ReactNode }) {
  return <div className={`${pad} py-9 sm:py-14`}><div className={wide}>{children}</div></div>;
}
export const SiteTitle = ({ children }: { children: React.ReactNode }) => (
  <h1 className="text-[clamp(34px,4.4vw,52px)] leading-[1.1] font-bold tracking-tight text-balance [[lang=hi]_&]:leading-[1.25]">{children}</h1>
);
export function Details({ rows }: { rows: [string, string][] }) {
  return (
    <dl>
      {rows.filter(([, value]) => value).map(([name, value]) => (
        <div key={name} className="flex flex-wrap gap-x-6 border-t border-line py-3">
          <dt className="w-44 shrink-0 text-muted">{name}</dt>
          <dd className="min-w-0 grow basis-52 font-semibold break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
