import "server-only";
import type { Metadata } from "next";
import { pathOf, siteText, type Lang, type SitePage } from "@/lib/site-text";
import { siteUrl } from "@/server/site-url";
import { getSite } from "./service";

export async function siteMetadata(lang: Lang, page: SitePage): Promise<Metadata> {
  const shop = await getSite();
  if (!shop) return { title: "Medical store", robots: { index: false } };
  const t = siteText[lang];
  const place = shop.city ? `${shop.name}, ${shop.city}` : shop.name;
  const names = { "": t.heroTitle, medicines: t.inStock, licence: t.licencePage, contact: t.contactTitle, privacy: t.privacy };
  const title = page === "" ? place : `${names[page]} | ${place}`;
  const description = `${place}. ${names[""]}.${page && page !== "medicines" ? ` ${names[page]}.` : ""}`;
  const url = siteUrl();
  return {
    metadataBase: url ? new URL(url) : undefined,
    title: { absolute: title },
    description,
    alternates: url ? { canonical: pathOf(lang, page), languages: { en: pathOf("en", page), hi: pathOf("hi", page) } } : undefined,
    openGraph: { title, description, type: "website", locale: lang === "hi" ? "hi_IN" : "en_IN" },
  };
}
