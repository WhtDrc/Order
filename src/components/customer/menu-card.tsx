"use client";

import "./menu-card.css";
import { useState } from "react";
import { Clock, Hand, Plus } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import type { MenuItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ItemBadge } from "./item-badge";

/**
 * Kartu menu. Ketuk kartu untuk membaliknya dan membaca deskripsi, ketuk lagi untuk kembali.
 * Tombol + di depan menambah langsung (atau membuka pilihan varian kalau menu punya varian).
 */
export function MenuCard({ item, qty, onAdd }: { item: MenuItem; qty: number; onAdd: (item: MenuItem) => void }) {
  const [flipped, setFlipped] = useState(false);
  const hasOptions = item.option_groups.length > 0;

  function add() {
    onAdd(item);
    setFlipped(false);
  }

  return (
    <div className={cn("mc", flipped && "mc-flipped")}>
      <div className="mc-inner">
        <div className="mc-face" inert={flipped}>
          <button
            type="button" className="mc-hit" onClick={() => setFlipped(true)}
            aria-label={`${item.name}, ${formatRupiah(item.price)}. Ketuk untuk melihat deskripsi`}
          >
            {item.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.image_url} alt="" className="mc-img" loading="lazy" decoding="async" />
            ) : (
              <span className="mc-initial">{item.name.slice(0, 1).toUpperCase()}</span>
            )}
            <span className="mc-shade" />
            <span className="mc-info">
              <span className="mc-name">{item.name}</span>
              <span className="mc-price">{formatRupiah(item.price)}</span>
            </span>
            {item.badge && <ItemBadge kind={item.badge} className="mc-badge" />}
            {qty > 0 && <span className={cn("mc-qty", item.badge && "mc-qty-low")}>{qty}</span>}
            {!item.is_available ? <span className="mc-out">Habis</span> : <span className="mc-tap" aria-hidden="true"><Hand size={14} /></span>}
          </button>
          {item.is_available && (
            <button type="button" className="mc-plus" aria-label={`Tambah ${item.name}`} onClick={add}>
              <Plus size={20} />
            </button>
          )}
        </div>

        <div className="mc-face mc-back" inert={!flipped} onClick={() => setFlipped(false)}>
          <h3 className="mc-title">{item.name}</h3>
          <div className="mc-meta">
            <span className="mc-chip"><Clock size={12} />sekitar {item.prep_minutes} mnt</span>
            {hasOptions && <span className="mc-chip">ada pilihan</span>}
          </div>
          <p className="mc-desc">{item.description || "Belum ada deskripsi untuk menu ini."}</p>
          <div className="mc-foot">
            <b>{formatRupiah(item.price)}</b>
            {item.is_available ? (
              <button type="button" className="mc-add" onClick={(e) => { e.stopPropagation(); add(); }}>
                <Plus size={16} />{hasOptions ? "Pilih" : "Tambah"}
              </button>
            ) : (
              <span className="mc-chip">Sedang habis</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
