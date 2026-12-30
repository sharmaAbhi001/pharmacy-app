import { connection } from "next/server";
import { connectDb } from "@/server/db/connect";
import { photoResponse } from "@/server/photo-response";
import { getPhoto } from "@/server/shop/service";

// Kept for only five minutes, so a photo leaves the web soon after consent is withdrawn.
export async function GET(_: Request, { params }: RouteContext<"/pharmacist-photo/[id]">) {
  await connection();
  await connectDb();
  return photoResponse(await getPhoto((await params).id, false).catch(() => null), "public, max-age=300");
}
