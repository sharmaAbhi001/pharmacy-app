import "server-only";
import { isMonth } from "@/lib/dates";
import type { Actor } from "@/server/actor";
import { getCurrentUser } from "@/server/auth/current-user";

export async function csvResponse(request: Request, name: string, make: (actor: Actor, month: string) => Promise<string>) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in first", { status: 401 });
  if (user.role !== "OWNER") return new Response("Only the owner can download this", { status: 403 });
  const month = new URL(request.url).searchParams.get("month") ?? "";
  if (!isMonth(month)) return new Response("Choose a month", { status: 400 });
  return new Response(await make(user, month), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}-${month}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
