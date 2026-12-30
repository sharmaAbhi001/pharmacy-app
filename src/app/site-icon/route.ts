import { DEFAULT_COLOR, themeOf } from "@/lib/theme";
import { getSite } from "@/server/public/service";

// The icon in the browser tab for a shop without a logo, drawn in the shop's colour.
export async function GET() {
  const design = (await getSite())?.design;
  const color = themeOf(design?.color ?? DEFAULT_COLOR, design?.accent ?? "")["--color-leaf"];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 34"><rect width="34" height="34" rx="8" fill="${color}"/><path d="M14 7h6v7h7v6h-7v7h-6v-7H7v-6h7z" fill="#fff"/></svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600" } });
}
