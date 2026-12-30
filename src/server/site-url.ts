import "server-only";

// The public address of the website, without a slash at the end. SITE_URL wins.
// On Vercel it can be left out: Vercel gives the production address by itself.
export function siteUrl(): string | null {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url = (process.env.SITE_URL?.trim() || (vercel ? `https://${vercel}` : "")).replace(/\/+$/, "");
  return url && URL.canParse(url) ? url : null;
}
