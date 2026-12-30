import type { CATEGORIES } from "@/lib/options";

type Category = (typeof CATEGORIES)[number];

// Pictures of packs with no name on them, one for each type of medicine. They show the type,
// never a brand, so a customer is not shown the wrong pack. The files are in public/packs.
const files: Record<Category, string> = {
  Tablets: "tablets", Capsules: "capsules", Syrups: "syrups", Injections: "injections", Drops: "drops",
  "Skin care": "skin", Powders: "powders", Inhalers: "inhalers", "Medical items": "items", Other: "other",
};

export function ProductArt({ category, needsPrescription, className = "" }: { category: string; needsPrescription?: boolean; className?: string }) {
  const file = category === "Tablets" && needsPrescription ? "tablets-rx" : (files[category as Category] ?? files.Other);
  // eslint-disable-next-line @next/next/no-img-element -- already small
  return <img src={`/packs/${file}.webp`} alt="" width={480} height={480} loading="lazy" decoding="async" className={className} />;
}

// The banner picture of a shop that has not added its own.
export function HeroArt({ className = "" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- already small
  return <img src="/packs/group.webp" alt="" width={1175} height={807} fetchPriority="high" className={className} />;
}
