import { Chip } from "@/components/ui/chip";
import type { SiteText } from "@/lib/site-text";
import type { PublicMedicine } from "@/server/public/service";

const looks = { available: "ok", few: "warn", out: "danger" } as const;

export function StockLabel({ medicine, t }: { medicine: PublicMedicine; t: SiteText }) {
  const exact = medicine.quantity ? t.packOf(medicine.quantity, medicine.unit) : null;
  return <Chip look={looks[medicine.level]}>{exact ?? t.level[medicine.level]}</Chip>;
}
