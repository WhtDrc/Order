import type { OrderItemOption } from "./types";

export interface CartInputLine { itemId: string; qty: number; optionIds: string[]; note?: string | null }

export interface PricingItem {
  id: string; name: string; price: number; is_available: boolean; prep_minutes?: number;
  option_groups: {
    id: string; name: string; is_required: boolean; allow_multiple: boolean;
    options: { id: string; name: string; price_delta: number; is_available: boolean }[];
  }[];
}

export interface PricedLine { menu_item_id: string; name: string; price: number; qty: number; note: string | null; options: OrderItemOption[]; prep_minutes: number }
export type PriceResult = { ok: true; lines: PricedLine[]; subtotal: number } | { ok: false; error: string };

/** Harga SELALU dihitung ulang dari database. Harga dari browser tidak pernah dipercaya. */
export function priceCart(lines: CartInputLine[], menu: Map<string, PricingItem>): PriceResult {
  const priced: PricedLine[] = [];
  for (const line of lines) {
    const item = menu.get(line.itemId);
    if (!item) return { ok: false, error: "Ada menu yang sudah tidak tersedia." };
    if (!item.is_available) return { ok: false, error: `${item.name} sedang habis.` };

    const known = new Map(item.option_groups.flatMap((g) => g.options.map((o) => [o.id, { g, o }] as const)));
    const picked = new Map<string, number>();
    const options: OrderItemOption[] = [];
    for (const id of new Set(line.optionIds)) {
      const hit = known.get(id);
      if (!hit) return { ok: false, error: `Pilihan untuk ${item.name} tidak valid.` };
      if (!hit.o.is_available) return { ok: false, error: `${hit.o.name} sedang habis.` };
      picked.set(hit.g.id, (picked.get(hit.g.id) ?? 0) + 1);
      options.push({ group: hit.g.name, name: hit.o.name, price: hit.o.price_delta });
    }
    for (const g of item.option_groups) {
      const n = picked.get(g.id) ?? 0;
      if (g.is_required && n === 0) return { ok: false, error: `Pilih ${g.name} untuk ${item.name}.` };
      if (!g.allow_multiple && n > 1) return { ok: false, error: `${g.name} hanya boleh satu pilihan.` };
    }

    const unit = item.price + options.reduce((a, o) => a + o.price, 0);
    priced.push({ menu_item_id: item.id, name: item.name, price: unit, qty: line.qty, note: line.note?.trim() || null, options, prep_minutes: item.prep_minutes ?? 5 });
  }
  return { ok: true, lines: priced, subtotal: priced.reduce((a, l) => a + l.price * l.qty, 0) };
}

/** Biaya layanan dulu, lalu pajak dihitung dari subtotal + layanan. */
export function computeTotals(subtotal: number, taxPercent: number, servicePercent: number) {
  const service = Math.round((subtotal * servicePercent) / 100);
  const tax = Math.round(((subtotal + service) * taxPercent) / 100);
  return { subtotal, service, tax, total: subtotal + service + tax };
}
