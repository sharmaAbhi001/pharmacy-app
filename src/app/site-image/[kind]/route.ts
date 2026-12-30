import { connection } from "next/server";
import { connectDb } from "@/server/db/connect";
import { photoResponse } from "@/server/photo-response";
import { getSite } from "@/server/public/service";
import { getSiteImage } from "@/server/shop/design";

// The address has the version of the picture in it, so a browser may keep it for a year.
export async function GET(_: Request, { params }: RouteContext<"/site-image/[kind]">) {
  await connection();
  const { kind } = await params;
  const shop = await getSite();
  if (!shop || (kind !== "logo" && kind !== "hero")) return new Response("Not found", { status: 404 });
  await connectDb();
  return photoResponse(await getSiteImage(shop.id, kind), "public, max-age=31536000, immutable");
}
