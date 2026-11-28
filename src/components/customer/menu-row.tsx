"use client";

import { Clock, Plus } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import type { MenuItem } from "@/lib/types";
import { ItemBadge } from "./item-badge";

/** Tampilan menu selain kartu foto: "daftar" (ringkas, foto kecil di kiri) dan "besar" (satu kolom, foto lebar). */
export function MenuRow({ item, qty, onAdd, variant }: { item: MenuItem; qty: number; onAdd: (item: MenuItem) => void; variant: "daftar" | "besar" }) {
  const hasOptions = item.option_groups.length > 0;
  const out = !item.is_available;

  const action = out ? (
    <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-bold text-muted">Sedang habis</span>
  ) : (
    <button
      type="button" onClick={() => onAdd(item)} aria-label={`Tambah ${item.name}`}
      className="inline-flex min-h-10 items-center gap-1.5 rounded-[var(--r-btn)] bg-brand px-4 text-sm font-bold text-brand-ink"
    >
      <Plus size={16} />{hasOptions ? "Pilih" : "Tambah"}{qty > 0 && <span className="ml-1 rounded-full bg-brand-ink px-1.5 text-xs text-brand">{qty}</span>}
    </button>
  );

  const photo = item.image_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={item.image_url} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
  ) : (
    <span className="grid size-full place-items-center bg-surface-2 font-display text-4xl font-semibold text-gold">{item.name.slice(0, 1).toUpperCase()}</span>
  );

  if (variant === "besar") {
    return (
      <article className="t-card overflow-hidden">
        <div className="relative aspect-[16/10] overflow-hidden bg-surface-2">
          {photo}
          {item.badge && <ItemBadge kind={item.badge} className="absolute left-3 top-3" />}
          {out && <span className="absolute right-3 top-3 rounded-full bg-black/65 px-3 py-1 text-xs font-bold text-white">Habis</span>}
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-xl font-semibold leading-tight">{item.name}</h3>
            <b className="shrink-0 text-gold">{formatRupiah(item.price)}</b>
          </div>
          {item.description && <p className="mt-1 line-clamp-3 text-sm text-ink-soft">{item.description}</p>}
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="flex items-center gap-1 text-xs text-muted"><Clock size={12} />sekitar {item.prep_minutes} mnt</span>
            {action}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="t-card flex gap-3 p-3">
      <div className="relative size-24 shrink-0 overflow-hidden rounded-[calc(var(--r-card)*0.6)] bg-surface-2">{photo}</div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-lg font-semibold leading-tight">{item.name}</h3>
          {item.badge && <ItemBadge kind={item.badge} className="shrink-0" />}
        </div>
        {item.description && <p className="mt-0.5 line-clamp-2 text-sm text-ink-soft">{item.description}</p>}
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <b className="text-gold">{formatRupiah(item.price)}</b>
          {action}
        </div>
      </div>
    </article>
  );
}
