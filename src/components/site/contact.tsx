import { siteText, type Lang } from "@/lib/site-text";
import { getSite } from "@/server/public/service";
import { addressOf, Details, lineButton, mainButton, mapLink, showPhone, SiteBody, SiteShell, SiteTitle } from "./shell";

export async function ContactPage({ lang }: { lang: Lang }) {
  const t = siteText[lang];
  const shop = await getSite();
  const out = { target: "_blank", rel: "noopener noreferrer" };
  return (
    <SiteShell lang={lang} page="contact" shop={shop}>
      {shop && (
        <SiteBody>
          <SiteTitle>{t.contactTitle}</SiteTitle>
          {!shop.phone && !shop.whatsapp && !shop.address && <p className="mt-5 text-lg">{t.soon}</p>}
          <div className="mt-8 grid items-start gap-x-16 gap-y-10 lg:grid-cols-2">
            <div className="min-w-0">
              {shop.phone && (
                <>
                  <a href={`tel:+91${shop.phone}`} className="text-[clamp(34px,4vw,46px)] leading-tight font-bold tracking-tight text-leaf">{showPhone(shop.phone)}</a>
                  <p className="mt-2 mb-5">{t.contactIntro}</p>
                </>
              )}
              <div className="flex flex-wrap gap-2.5">
                {shop.phone && <a href={`tel:+91${shop.phone}`} className={mainButton}>{t.call}</a>}
                {shop.whatsapp && <a href={`https://wa.me/91${shop.whatsapp}`} {...out} className={lineButton}>{t.whatsapp}</a>}
              </div>
            </div>
            <div className="flex min-w-0 flex-col gap-9">
              {shop.address && (
                <section className="rounded-xl bg-mist p-6">
                  <h2 className="mb-1.5 text-2xl font-bold">{t.address}</h2>
                  <p className="mb-4 text-[19px]">{shop.name}<br />{addressOf(shop)}</p>
                  <a href={mapLink(shop)} {...out} className={lineButton}>{t.directions}</a>
                </section>
              )}
              {shop.hoursWeek && (
                <section>
                  <h2 className="mb-3 text-2xl font-bold">{t.hours}</h2>
                  <Details rows={[[t.weekdays, shop.hoursWeek], [t.sunday, shop.hoursSunday || t.closed]]} />
                </section>
              )}
            </div>
          </div>
        </SiteBody>
      )}
    </SiteShell>
  );
}
