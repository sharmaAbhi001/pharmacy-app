export const CATEGORIES = [
  "Tablets", "Capsules", "Syrups", "Injections", "Drops", "Skin care", "Powders", "Inhalers", "Medical items", "Other",
] as const;
export const UNITS = [
  "tablet", "capsule", "bottle", "tube", "sachet", "vial", "ampoule", "inhaler", "piece",
] as const;
// What one of each type is usually sold as.
export const UNIT_OF: Record<(typeof CATEGORIES)[number], (typeof UNITS)[number]> = {
  Tablets: "tablet", Capsules: "capsule", Syrups: "bottle", Injections: "vial", Drops: "bottle", "Skin care": "tube",
  Powders: "sachet", Inhalers: "inhaler", "Medical items": "piece", Other: "piece",
};
// Reads 15, 15's, 15 tablets and 10x15. Something like "100 ml" is not a count, so it gives 0.
export const packSize = (text: string) => Number(text.trim().match(/^(?:\d+\s*[x*]\s*)?(\d+)\s*(?:['’]?s|tab\w*|cap\w*)?$/i)?.[1] ?? 0);

export const GST_RATES = [0, 5, 18] as const;

export const PAY_METHODS = { CASH: "Cash", UPI: "UPI", CARD: "Card", DUE: "Pay later" } as const;
export type PayMethod = keyof typeof PAY_METHODS;
export const PAY_KEYS = Object.keys(PAY_METHODS) as [PayMethod, ...PayMethod[]];

export const SETTLE_METHODS = { CASH: "Cash", UPI: "UPI", CARD: "Card", BANK: "Bank transfer", CREDIT_NOTE: "Credit note" } as const;
export type SettleMethod = keyof typeof SETTLE_METHODS;
export const SETTLE_KEYS = Object.keys(SETTLE_METHODS) as [SettleMethod, ...SettleMethod[]];

export const PURCHASE_METHODS = { DUE: "Pay later", UPI: "Paid by UPI", CASH: "Paid in cash", BANK: "Paid by bank transfer" } as const;
export type PurchaseMethod = keyof typeof PURCHASE_METHODS;
export const PURCHASE_KEYS = Object.keys(PURCHASE_METHODS) as [PurchaseMethod, ...PurchaseMethod[]];

export const ADJUST_REASONS = {
  SUPPLIER_RETURN: "Return to supplier",
  EXPIRED: "Expired",
  DAMAGED: "Damaged",
  COUNT: "Count was wrong",
} as const;
export type AdjustReason = keyof typeof ADJUST_REASONS;
export const ADJUST_KEYS = Object.keys(ADJUST_REASONS) as [AdjustReason, ...AdjustReason[]];

export const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"}`;
