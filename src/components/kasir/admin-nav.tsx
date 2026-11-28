"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/kasir", label: "Pesanan" },
  { href: "/admin", label: "Laporan" },
  { href: "/admin/struk", label: "Struk dan riwayat" },
  { href: "/admin/menu", label: "Menu" },
  { href: "/admin/tampilan", label: "Tampilan" },
  { href: "/admin/meja", label: "Meja dan QR" },
  { href: "/admin/po", label: "Pre-order" },
  { href: "/admin/staf", label: "Staf" },
];

export function AdminNav() {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" || href === "/kasir" ? path === href : path.startsWith(href));
  return (
    <nav aria-label="Menu admin" className="no-scrollbar mx-auto flex w-full max-w-[96rem] gap-1 overflow-x-auto border-t border-line px-4 sm:px-6">
      {ITEMS.map((i) => (
        <Link key={i.href} href={i.href} aria-current={active(i.href) ? "page" : undefined}
          className={cn("shrink-0 border-b-2 px-4 py-3 text-sm font-bold transition", active(i.href) ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink")}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
