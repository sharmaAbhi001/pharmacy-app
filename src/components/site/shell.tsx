import Link from "next/link";
import { pathOf, siteText, type Lang, type SitePage } from "@/lib/site-text";
import type { PublicShop } from "@/server/public/service";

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
  const menu: [SitePage, string][] = [["", t.menu.home], ["medicines", t.menu.medicines], ["licence", t.menu.licence], ["contact", t.menu.contact]];
  return (
    <div lang={lang} className="flex min-h-dvh flex-col">
      <header className={`flex flex-wrap items-center gap-x-7 gap-y-2 border-b border-line py-3 ${pad}`}>
        <Link href={pathOf(lang, "")} className="mr-auto flex min-w-0 items-center gap-2.5 text-[21px] leading-tight font-bold no-underline">
          <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" className="shrink-0">
            <rect width="34" height="34" rx="8" fill="#0a5c43" />
            <path d="M14 7h6v7h7v6h-7v7h-6v-7H7v-6h7z" fill="#ffffff" />
          </svg>
          <span>{shop.name}</span>
        </Link>
        <nav aria-label={lang === "hi" ? "मुख्य मेन्यू" : "Main menu"} className="order-3 flex w-full justify-between gap-x-5 sm:w-auto md:order-none">
          {menu.map(([to, name]) => (
            <Link
              key={to}
              href={pathOf(lang, to)}
              aria-current={to === page ? "page" : undefined}
              className={`py-2.5 font-medium ${to === page ? "text-leaf underline decoration-[3px] underline-offset-8" : ""}`}
            >
              {name}
            </Link>
          ))}
        </nav>
        <Link href={pathOf(other, page)} lang={other} hrefLang={other} className="inline-flex min-h-11 items-center rounded-md border border-edge px-3.5 font-semibold">
          {t.otherLang}
        </Link>
      </header>
      <main className="grow">{children}</main>
      <footer className={`bg-ink py-8 text-[#d6e8df] ${pad}`}>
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
