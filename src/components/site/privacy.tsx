import { siteText, type Lang } from "@/lib/site-text";
import { getSite } from "@/server/public/service";
import { SiteBody, SiteShell, SiteTitle } from "./shell";

export async function PrivacyPage({ lang }: { lang: Lang }) {
  const t = siteText[lang];
  return (
    <SiteShell lang={lang} page="privacy" shop={await getSite()}>
      <SiteBody>
        <SiteTitle>{t.privacy}</SiteTitle>
        {t.privacySections.map(([title, text]) => (
          <section key={title} className="mt-8 max-w-[64ch]">
            <h2 className="text-2xl font-bold">{title}</h2>
            <p className="mt-1.5 text-lg">{text}</p>
          </section>
        ))}
      </SiteBody>
    </SiteShell>
  );
}
