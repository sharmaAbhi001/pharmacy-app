"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { isActive, type NavItem } from "@/lib/admin-nav";

type Props = { shopName: string; userName: string; groups: NavItem[][]; signOut: () => Promise<void> };

export function AdminMenu({ shopName, userName, groups, signOut }: Props) {
  const pathname = usePathname();
  // Only matters on a phone. On a wide screen the menu is always open.
  const [open, setOpen] = useState(false);

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex items-start justify-between gap-3 px-3.5">
        <div className="min-w-0">
          <p className="text-xl font-bold leading-tight break-words">{shopName}</p>
          <p className="mt-0.5 text-[15px] text-[#d6e8df]">Signed in as {userName}</p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="admin-menu"
          onClick={() => setOpen(!open)}
          className="min-h-11 shrink-0 cursor-pointer rounded-[7px] border border-white px-4 font-semibold lg:hidden"
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>
      <div id="admin-menu" className={`${open ? "flex" : "hidden"} grow flex-col gap-4 lg:flex`}>
        <nav aria-label="Admin" className="flex flex-col gap-3.5">
          {groups.map((group) => (
            <ul key={group[0].href} className="flex flex-col gap-0.5">
              {group.map((item) => (
                <li key={item.href}>
                  <MenuItem item={item} active={isActive(pathname, item.href)} onOpen={() => setOpen(false)} />
                </li>
              ))}
            </ul>
          ))}
        </nav>
        <div className="mt-auto flex flex-wrap gap-x-5 px-3.5">
          <Link href="/" className="py-2 underline">
            View website
          </Link>
          <form action={signOut}>
            <button type="submit" className="cursor-pointer py-2 underline">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function MenuItem({ item, active, onOpen }: { item: NavItem; active: boolean; onOpen: () => void }) {
  const shape = "flex min-h-11 items-center rounded-[7px] px-3.5 font-semibold";
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={onOpen}
      className={`${shape} ${active ? "bg-white text-leaf" : "text-white hover:bg-leaf-dark"}`}
    >
      {item.label}
    </Link>
  );
}
