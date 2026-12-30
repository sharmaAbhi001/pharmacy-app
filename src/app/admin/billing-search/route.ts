import { getCurrentUser } from "@/server/auth/current-user";
import { searchToSell } from "@/server/billing/service";

// A plain GET request, because the billing screen needs to stop an old search
// when the next letter is typed. Server actions wait for each other.
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "signed out" }, { status: 401 });
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return Response.json(await searchToSell(user, q), { headers: { "Cache-Control": "no-store" } });
}
