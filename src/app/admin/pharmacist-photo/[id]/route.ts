import { getCurrentUser } from "@/server/auth/current-user";
import { photoResponse } from "@/server/photo-response";
import { getPhoto } from "@/server/shop/service";

export async function GET(_: Request, { params }: RouteContext<"/admin/pharmacist-photo/[id]">) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in first", { status: 401 });
  const photo = await getPhoto((await params).id, true, user.pharmacyId).catch(() => null);
  return photoResponse(photo, "private, max-age=3600");
}
