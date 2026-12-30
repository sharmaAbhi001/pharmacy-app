import { getSite, searchPublic } from "@/server/public/service";

export type Suggestions = Awaited<ReturnType<typeof searchPublic>>;

// Answers the search box on the public website while a visitor types.
export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 100);
  const shop = q ? await getSite() : null;
  if (!shop) return Response.json(null);
  return Response.json(await searchPublic(shop, { q, limit: 6 }), { headers: { "Cache-Control": "no-store" } });
}
