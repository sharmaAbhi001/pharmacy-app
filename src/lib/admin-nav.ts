import type { Role } from "./roles";

export type NavItem = {
  label: string;
  href: string;
  ownerOnly?: boolean;
};

const GROUPS: NavItem[][] = [
  [{ label: "Dashboard", href: "/admin" }],
  [
    { label: "New bill", href: "/admin/billing" },
    { label: "Bills", href: "/admin/bills" },
  ],
  [
    { label: "Medicines", href: "/admin/medicines" },
    { label: "Stock by batch", href: "/admin/stock" },
    { label: "Purchases", href: "/admin/purchases" },
    { label: "Import stock", href: "/admin/import", ownerOnly: true },
  ],
  [
    { label: "Dues", href: "/admin/dues" },
    { label: "Reports", href: "/admin/reports", ownerOnly: true },
  ],
  [
    { label: "Pharmacists", href: "/admin/pharmacists", ownerOnly: true },
    { label: "Shop and licence", href: "/admin/shop", ownerOnly: true },
    { label: "Staff", href: "/admin/staff", ownerOnly: true },
    { label: "Settings", href: "/admin/settings" },
  ],
];

// /admin/bills/123 marks Bills in the menu.
export function isActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

// This only decides what the menu shows. Each page and action checks the role itself.
export function navFor(role: Role): NavItem[][] {
  return GROUPS.map((group) => group.filter((item) => role === "OWNER" || !item.ownerOnly)).filter(
    (group) => group.length > 0,
  );
}
