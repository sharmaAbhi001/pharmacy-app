import "server-only";
import type { getPhoto } from "@/server/shop/service";

export function photoResponse(photo: Awaited<ReturnType<typeof getPhoto>>, cache: string) {
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(photo.bytes as Uint8Array<ArrayBuffer>, {
    headers: { "Content-Type": photo.type, "Cache-Control": cache, "Content-Disposition": "inline" },
  });
}
