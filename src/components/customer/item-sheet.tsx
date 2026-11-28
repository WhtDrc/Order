"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/format";
import type { MenuItem, OptionGroup, MenuOption } from "@/lib/types";
import { useCart } from "./cart-provider";
import { Sheet } from "./sheet";

export function ItemSheet({ item, onClose }: { item: MenuItem | null; onClose: () => void }) {
  return (
    <Sheet open={!!item} onClose={onClose} title={item?.name ?? ""}>
      {item && <ItemForm key={item.id} item={item} onDone={onClose} />}
    </Sheet>
  );
}

function ItemForm({ item, onDone }: { item: MenuItem; onDone: () => void }) {
  const cart = useCart();
  const [sel, setSel] = useState<Record<string, string[]>>({});
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const chosen = item.option_groups.flatMap((g) => g.options.filter((o) => (sel[g.id] ?? []).includes(o.id)));
  const unit = item.price + chosen.reduce((a, o) => a + o.price_delta, 0);

  function toggle(g: OptionGroup, o: MenuOption) {
    setError(null);
    setSel((s) => {
      const cur = s[g.id] ?? [];
      const next = g.allow_multiple ? (cur.includes(o.id) ? cur.filter((x) => x !== o.id) : [...cur, o.id]) : [o.id];
      return { ...s, [g.id]: next };
    });
  }

  function submit() {
    const missing = item.option_groups.find((g) => g.is_required && !(sel[g.id]?.length));
    if (missing) return setError(`Pilih ${missing.name} dulu.`);
    const ids = chosen.map((o) => o.id).sort();
    cart.add({
      key: `${item.id}|${ids.join(",")}|${note.trim()}`, itemId: item.id, name: item.name, unit, qty,
      optionIds: ids, optionNames: chosen.map((o) => o.name), note: note.trim(),
    });
    onDone();
  }

  return (
    <div className="grid gap-4">
      {item.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.image_url} alt="" className="aspect-[16/10] w-full rounded-2xl object-cover" />
      )}
      {item.description && <p className="text-muted">{item.description}</p>}

      {item.option_groups.map((g) => (
        <fieldset key={g.id} className="grid gap-1">
          <legend className="font-bold">
            {g.name} <span className="text-sm font-normal text-muted">{g.is_required ? "wajib, pilih satu" : g.allow_multiple ? "boleh lebih dari satu" : "opsional"}</span>
          </legend>
          {g.options.map((o) => (
            <label key={o.id} className={`flex min-h-12 items-center gap-3 border-b border-line ${o.is_available ? "" : "opacity-50"}`}>
              <input
                type={g.allow_multiple ? "checkbox" : "radio"} name={g.id} disabled={!o.is_available}
                checked={(sel[g.id] ?? []).includes(o.id)} onChange={() => toggle(g, o)}
                className="size-5 accent-[var(--brand)]"
              />
              <span className="flex-1">{o.name}{!o.is_available && " (habis)"}</span>
              {o.price_delta > 0 && <span className="text-sm text-muted">+{formatRupiah(o.price_delta)}</span>}
            </label>
          ))}
        </fieldset>
      ))}

      <input
        value={note} onChange={(e) => setNote(e.target.value)} maxLength={100} placeholder="Catatan, mis. jangan pedas"
        className="min-h-12 w-full rounded-2xl border border-line bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-brand"
      />
      {error && <p role="alert" className="text-sm font-bold text-danger">{error}</p>}

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1 rounded-full border border-line">
          <button type="button" aria-label="Kurangi" className="grid size-11 place-items-center" onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus size={16} /></button>
          <span className="min-w-6 text-center font-bold">{qty}</span>
          <button type="button" aria-label="Tambah" className="grid size-11 place-items-center" onClick={() => setQty((q) => Math.min(50, q + 1))}><Plus size={16} /></button>
        </div>
        <Button className="flex-1" size="lg" onClick={submit}>Tambah, {formatRupiah(unit * qty)}</Button>
      </div>
    </div>
  );
}
