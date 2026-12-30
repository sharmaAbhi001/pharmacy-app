import type { Role } from "./roles";

export type NavItem = {
  label: string;
  href: string;
  ownerOnly?: boolean;
};

const GROUPS: NavItem[][] = [
  [{ label: "Dashboard", href: "/admin" }],
  [
    { label: "Sell medicine", href: "/admin/billing" },
    { label: "Bills", href: "/admin/bills" },
  ],
  [
    { label: "Add stock", href: "/admin/purchases/new" },
    { label: "Medicines", href: "/admin/medicines" },
    { label: "Batches and expiry", href: "/admin/stock" },
    { label: "Supplier bills", href: "/admin/purchases" },
  ],
  [
    { label: "Dues", href: "/admin/dues" },
    { label: "Reports", href: "/admin/reports", ownerOnly: true },
  ],
  [
    { label: "Pharmacists", href: "/admin/pharmacists", ownerOnly: true },
    { label: "Shop and licence", href: "/admin/shop", ownerOnly: true },
    { label: "Website design", href: "/admin/design", ownerOnly: true },
    { label: "Staff", href: "/admin/staff", ownerOnly: true },
    { label: "Settings", href: "/admin/settings" },
  ],
];

// /admin/bills/123 marks Bills in the menu. Pages that belong to another item are named here.
const BELONGS: Record<string, string> = { "/admin/import": "/admin/purchases/new" };
export function isActive(pathname: string, href: string) {
  const path = BELONGS[pathname] ?? pathname;
  if (path === href) return true;
  return href !== "/admin" && path !== "/admin/purchases/new" && path.startsWith(`${href}/`);
}

// This only decides what the menu shows. Each page and action checks the role itself.
export function navFor(role: Role): NavItem[][] {
  return GROUPS.map((group) => group.filter((item) => role === "OWNER" || !item.ownerOnly)).filter(
    (group) => group.length > 0,
  );
}
