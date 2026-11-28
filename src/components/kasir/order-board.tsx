"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, ChefHat, Wallet, type LucideIcon } from "lucide-react";
import { useOrdersRealtime } from "@/hooks/use-orders-realtime";
import { playBeep } from "@/lib/beep";
import { ROLES, type OrderStatus, type Role } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { OrderWithRelations } from "@/lib/types";
import { OrderCard, type CardStore } from "./order-card";
import { ReceiptDialog } from "./receipt-dialog";

interface Column { key: OrderStatus; title: string; hint: string; empty: string; icon: LucideIcon; roles: readonly Role[] }

const COLUMNS: Column[] = [
  { key: "awaiting_payment", title: "Menunggu bayar", hint: "Terima uang atau cek mutasi, lalu tandai lunas.", empty: "Belum ada pesanan baru. Pesanan pelanggan akan muncul di sini.", icon: Wallet, roles: ["owner", "kasir"] },
  { key: "preparing", title: "Disiapkan", hint: "Pesanan sudah lunas dan sedang dibuat.", empty: "Tidak ada yang sedang disiapkan.", icon: ChefHat, roles: ROLES },
  { key: "ready", title: "Siap diambil", hint: "Tunggu pelanggan mengambil pesanannya.", empty: "Belum ada pesanan yang siap.", icon: BellRing, roles: ROLES },
];

export function OrderBoard({ orders, role, store, tenantId }: { orders: OrderWithRelations[]; role: Role; store: CardStore; tenantId: string }) {
  const router = useRouter();
  const columns = COLUMNS.filter((c) => c.roles.includes(role));
  const [tab, setTab] = useState<OrderStatus>(columns[0].key);
  const [receipt, setReceipt] = useState<OrderWithRelations | null>(null);

  // Dapur hanya perlu bunyi untuk pesanan yang sudah lunas; kasir juga untuk pesanan tunai baru.
  useOrdersRealtime({
    tenantId,
    onChange: () => router.refresh(),
    onNewOrder: (kind) => {
      if (kind === "cash" && role === "dapur") return;
      playBeep();
    },
  });

  return (
    <>
      <div className={cn("grid gap-6", columns.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2")}>
        {columns.map((col) => {
          const list = orders.filter((o) => o.status === col.key);
          return (
            <section key={col.key} aria-label={col.title} className={cn("min-w-0 lg:block", tab === col.key ? "block" : "hidden")}>
              <div className="flex items-center gap-2">
                <col.icon size={20} className="text-gold" />
                <h2 className="text-xl font-semibold">{col.title}</h2>
                <span className="rounded-full bg-brand px-2.5 py-0.5 text-sm font-bold text-brand-ink">{list.length}</span>
              </div>
              <p className="mb-3 mt-1 text-sm text-muted">{col.hint}</p>
              {list.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-line px-4 py-10 text-center text-muted">{col.empty}</p>
              ) : (
                <div className="grid gap-3">{list.map((o) => <OrderCard key={o.id} order={o} role={role} store={store} onCompleted={setReceipt} />)}</div>
              )}
            </section>
          );
        })}
      </div>

      <nav aria-label="Pilih kolom pesanan" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
        className="no-print fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {columns.map((col) => {
          const count = orders.filter((o) => o.status === col.key).length;
          return (
            <button key={col.key} type="button" aria-pressed={tab === col.key} onClick={() => setTab(col.key)}
              className={cn("flex min-h-16 flex-col items-center justify-center gap-0.5 text-sm font-bold", tab === col.key ? "text-brand" : "text-muted")}>
              <span className="relative">
                <col.icon size={22} />
                {count > 0 && <span className="absolute -right-3 -top-2 grid min-w-5 place-items-center rounded-full bg-champagne px-1 text-xs text-[#13201b]">{count}</span>}
              </span>
              {col.title}
            </button>
          );
        })}
      </nav>

      <ReceiptDialog order={receipt} store={store} onClose={() => setReceipt(null)} />
    </>
  );
}
