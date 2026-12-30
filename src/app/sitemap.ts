import type { MetadataRoute } from "next";
import { pathOf, type SitePage } from "@/lib/site-text";
import { siteUrl } from "@/server/site-url";

const PAGES: SitePage[] = ["", "medicines", "licence", "contact", "privacy"];

export default function sitemap(): MetadataRoute.Sitemap {
  const url = siteUrl();
  if (!url) return [];
  return PAGES.flatMap((page) => {
    const languages = { en: url + pathOf("en", page), hi: url + pathOf("hi", page) };
    return [languages.en, languages.hi].map((address) => ({ url: address, alternates: { languages } }));
  });
}
