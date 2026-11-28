"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { CalendarClock, ReceiptText, ShoppingBag } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import type { StoreSettings } from "@/lib/store";
import type { LayoutId } from "@/lib/theme";
import type { Category, MenuItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CartProvider, useCart } from "./cart-provider";
import { CheckoutSheet } from "./checkout-sheet";
import { ItemSheet } from "./item-sheet";
import { MenuCard } from "./menu-card";
import { MenuRow } from "./menu-row";

export type Mode =
  | { kind: "table"; token: string; label: string }
  | { kind: "po"; name: string; closesLabel: string; pickupLabel: string | null };

export interface MenuSlots { announce?: ReactNode; hero?: ReactNode; footer?: ReactNode }
export interface MenuScreenProps { store: StoreSettings; categories: Category[]; items: MenuItem[]; mode: Mode; layout?: LayoutId; slots?: MenuSlots }
const scopeOf = (mode: Mode) => (mode.kind === "table" ? `t:${mode.token}` : "po");

export function MenuScreen(props: MenuScreenProps) {
  return (
    <CartProvider scope={scopeOf(props.mode)}>
      <Screen {...props} />
    </CartProvider>
  );
}

function Screen({ store, categories, items, mode, layout = "kartu", slots }: MenuScreenProps) {
  const cart = useCart();
  const scope = scopeOf(mode);
  const [cat, setCat] = useState("all");
  const [picked, setPicked] = useState<MenuItem | null>(null);
  const [checkout, setCheckout] = useState(false);
  const [lastToken, setLastToken] = useState<string | null>(null);

  useEffect(() => {
    try { setLastToken(localStorage.getItem(`qorder.last.${scope}`)); } catch { /* abaikan */ }
  }, [scope]);

  const activeIds = new Set(categories.map((c) => c.id));
  const visible = items.filter((i) => !i.category_id || activeIds.has(i.category_id));
  const tabs = [
    { id: "all", name: "Semua" },
    ...categories.map((c) => ({ id: c.id, name: c.name })),
    ...(visible.some((i) => !i.category_id) ? [{ id: "none", name: "Lainnya" }] : []),
  ];
  const list = visible.filter((i) => cat === "all" || (cat === "none" ? !i.category_id : i.category_id === cat));
  const qtyOf = (id: string) => cart.lines.filter((l) => l.itemId === id).reduce((a, l) => a + l.qty, 0);

  // Menu tanpa varian langsung masuk keranjang; menu bervarian membuka lembar pilihan.
  function handleAdd(item: MenuItem) {
    if (item.option_groups.length > 0) return setPicked(item);
    cart.add({ key: `${item.id}||`, itemId: item.id, name: item.name, unit: item.price, qty: 1, optionIds: [], optionNames: [], note: "" });
  }

  return (
    <div className="mx-auto min-h-dvh w-full max-w-lg pb-32">
      {slots?.announce}
      <header className="sticky top-0 z-30 bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="flex items-center gap-3 px-5 pb-3 pt-4">
          {store.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={store.logo_url} alt="" className="size-12 rounded-2xl object-cover" />
          ) : (
            <span className="grid size-12 place-items-center rounded-2xl bg-brand font-display text-xl font-semibold text-brand-ink">{store.name.slice(0, 1).toUpperCase()}</span>
          )}
          <div className="min-w-0">
            <h1 className="truncate font-display text-2xl font-semibold leading-tight">{store.name}</h1>
            {store.tagline && <p className="truncate text-sm text-muted">{store.tagline}</p>}
          </div>
        </div>
        <div className="h-px bg-linear-to-r from-champagne to-transparent" />
        <nav aria-label="Kategori menu" className="no-scrollbar flex gap-6 overflow-x-auto border-b border-line px-5">
          {tabs.map((t) => (
            <button key={t.id} type="button" onClick={() => setCat(t.id)} aria-pressed={cat === t.id}
              className={cn("min-h-12 shrink-0 border-b-2 font-bold", cat === t.id ? "border-champagne text-ink" : "border-transparent text-muted")}>
              {t.name}
            </button>
          ))}
        </nav>
      </header>

      {slots?.hero && <div className="px-5 pt-4">{slots.hero}</div>}

      <main className="px-5">
        {mode.kind === "po" && (
          <div className="t-card mt-4 flex gap-3 p-4">
            <CalendarClock className="mt-0.5 shrink-0 text-gold" size={20} />
            <div className="text-sm">
              <p className="font-bold">{mode.name}</p>
              <p className="text-muted">Dibuka sampai {mode.closesLabel}{mode.pickupLabel ? `. Pengambilan ${mode.pickupLabel}.` : "."}</p>
            </div>
          </div>
        )}
        {lastToken && (
          <Link href={`/order/${lastToken}`} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-[var(--r-btn)] border border-line px-4 text-sm font-bold">
            <ReceiptText size={16} /> Lihat pesanan terakhir
          </Link>
        )}

        {list.length === 0 && <p className="py-16 text-center text-muted">Belum ada menu di kategori ini.</p>}
        <ul className={layout === "kartu" ? "grid grid-cols-2 gap-3 py-4" : "grid gap-3 py-4"}>
          {list.map((it) => (
            <li key={it.id}>
              {layout === "kartu"
                ? <MenuCard item={it} qty={qtyOf(it.id)} onAdd={handleAdd} />
                : <MenuRow item={it} qty={qtyOf(it.id)} onAdd={handleAdd} variant={layout} />}
            </li>
          ))}
        </ul>
      </main>

      {slots?.footer && <div className="grid gap-4 px-5 pb-6">{slots.footer}</div>}

      {cart.count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => setCheckout(true)}
            className="mx-auto flex w-full max-w-lg items-center justify-between rounded-[var(--r-btn)] bg-brand py-2 pl-5 pr-2 text-brand-ink shadow-2xl">
            <span className="flex items-center gap-2 font-bold"><ShoppingBag size={18} />{cart.count} item</span>
            <span className="rounded-[var(--r-btn)] bg-brand-ink px-5 py-2.5 font-bold text-brand">{formatRupiah(cart.subtotal)}</span>
          </button>
        </div>
      )}

      <ItemSheet item={picked} onClose={() => setPicked(null)} />
      <CheckoutSheet open={checkout && cart.count > 0} onClose={() => setCheckout(false)} store={store} mode={mode} scope={scope} />
    </div>
  );
}
