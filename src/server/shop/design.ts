import { z } from "zod";
import { DEFAULT_ACCENT, DEFAULT_COLOR, isColor } from "@/lib/theme";
import { onlyOwner, type Actor } from "@/server/actor";
import { Pharmacy } from "@/server/db/models/pharmacy";
import { IMAGE_KINDS, SiteImage, type ImageKind } from "@/server/db/models/site-image";
import { UserError } from "@/server/errors";
import { imageType } from "./service";

// Everything that makes the website look like this shop and no other.
// An empty text means the standard text is shown.
const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer.`);
const color = z.string().trim().toLowerCase().refine(isColor, "Choose a colour.");
export const designSchema = z.object({
  color,
  accent: color,
  notice: text(90),
  noticeHi: text(90),
  heroTitle: text(70),
  heroTitleHi: text(70),
  heroText: text(160),
  heroTextHi: text(160),
});
export type DesignDetails = z.infer<typeof designSchema>;
export type Design = DesignDetails & { logo: string | null; hero: string | null };

export function toDesign(doc: Partial<Record<keyof DesignDetails | "logoVersion" | "heroVersion", string | null>>): Design {
  const image = (kind: ImageKind) => (doc[`${kind}Version`] ? `/site-image/${kind}?v=${doc[`${kind}Version`]}` : null);
  return {
    color: doc.color || DEFAULT_COLOR,
    accent: doc.accent || DEFAULT_ACCENT,
    notice: doc.notice ?? "",
    noticeHi: doc.noticeHi ?? "",
    heroTitle: doc.heroTitle ?? "",
    heroTitleHi: doc.heroTitleHi ?? "",
    heroText: doc.heroText ?? "",
    heroTextHi: doc.heroTextHi ?? "",
    logo: image("logo"),
    hero: image("hero"),
  };
}

export async function getDesign(actor: Pick<Actor, "pharmacyId">): Promise<Design> {
  return toDesign((await Pharmacy.findById(actor.pharmacyId).lean()) ?? {});
}

const MAX_BYTES: Record<ImageKind, number> = { logo: 300 * 1024, hero: 900 * 1024 };

// A picture that is null is taken off the website. One that is undefined stays as it is.
export async function saveDesign(actor: Actor, details: DesignDetails, images: Partial<Record<ImageKind, Uint8Array | null>>) {
  onlyOwner(actor);
  const update: Record<string, string> = { ...details };
  const types = new Map<ImageKind, string>();
  for (const kind of IMAGE_KINDS) {
    const bytes = images[kind];
    if (!bytes) continue;
    const type = imageType(bytes);
    if (!type) throw new UserError("Choose a JPG, PNG or WebP picture.", kind);
    if (bytes.byteLength > MAX_BYTES[kind]) throw new UserError("This picture is too large.", kind);
    types.set(kind, type);
  }
  for (const kind of IMAGE_KINDS) {
    const bytes = images[kind];
    if (bytes === undefined) continue;
    const filter = { pharmacyId: actor.pharmacyId, kind };
    if (bytes) await SiteImage.updateOne(filter, { $set: { data: Buffer.from(bytes), type: types.get(kind) } }, { upsert: true });
    else await SiteImage.deleteOne(filter);
    update[`${kind}Version`] = bytes ? Date.now().toString(36) : "";
  }
  await Pharmacy.updateOne({ _id: actor.pharmacyId }, { $set: update });
}

export async function getSiteImage(pharmacyId: string, kind: ImageKind) {
  const doc = await SiteImage.findOne({ pharmacyId, kind }).lean();
  if (!doc) return null;
  // lean() gives the MongoDB Binary type instead of a Buffer.
  const raw = doc.data as unknown as Buffer | { buffer: Uint8Array };
  return { bytes: new Uint8Array(Buffer.isBuffer(raw) ? raw : raw.buffer), type: doc.type };
}
