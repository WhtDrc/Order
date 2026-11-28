"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/format";
import { computeTotals } from "@/lib/pricing";
import type { StoreSettings } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useCart } from "./cart-provider";
import type { Mode } from "./menu-screen";
import { Sheet } from "./sheet";

const field = "min-h-12 w-full rounded-2xl border border-line bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-brand";

export function CheckoutSheet({ open, onClose, store, mode, scope }: { open: boolean; onClose: () => void; store: StoreSettings; mode: Mode; scope: string }) {
  const cart = useCart();
  const router = useRouter();
  const po = mode.kind === "po";

  const methods = ([store.accept_cash && "cash", store.accept_qris && (store.qris_dynamic || store.qris_image_url) && "qris"].filter(Boolean)) as ("cash" | "qris")[];
  const [pay, setPay] = useState<"cash" | "qris">(methods[0] ?? "cash");
  const [type, setType] = useState<"dine_in" | "takeaway">("dine_in");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totals = computeTotals(cart.subtotal, store.tax_percent, store.service_percent);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || cart.lines.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          scope: po ? "po" : "table",
          tableToken: mode.kind === "table" ? mode.token : undefined,
          orderType: po ? "preorder" : type,
          paymentMethod: pay,
          customerName: name, customerPhone: phone, note,
          items: cart.lines.map((l) => ({ itemId: l.itemId, qty: l.qty, optionIds: l.optionIds, note: l.note })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { orderToken?: string; error?: string };
      if (!res.ok || !data.orderToken) return setError(data.error ?? "Gagal membuat pesanan.");
      try { localStorage.setItem(`qorder.last.${scope}`, data.orderToken); } catch { /* abaikan */ }
      cart.clear();
      router.push(`/order/${data.orderToken}`);
    } catch {
      setError("Koneksi bermasalah. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Pesanan kamu">
      <form onSubmit={submit} className="grid gap-4">
        <ul className="grid">
          {cart.lines.map((l) => (
            <li key={l.key} className="flex items-center justify-between gap-3 border-b border-line py-3">
              <div className="min-w-0">
                <p className="font-bold">{l.name}</p>
                {(l.optionNames.length > 0 || l.note) && <p className="text-sm text-muted">{[...l.optionNames, l.note].filter(Boolean).join(", ")}</p>}
                <p className="text-sm font-bold text-gold">{formatRupiah(l.unit * l.qty)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" aria-label="Hapus item" className="grid size-9 place-items-center rounded-full text-muted hover:bg-danger/10 hover:text-danger" onClick={() => cart.setQty(l.key, 0)}><Trash2 size={16} /></button>
                <div className="flex items-center rounded-full border border-line">
                  <button type="button" aria-label="Kurangi" className="grid size-10 place-items-center" onClick={() => cart.setQty(l.key, l.qty - 1)}><Minus size={16} /></button>
                  <span className="min-w-6 text-center font-bold">{l.qty}</span>
                  <button type="button" aria-label="Tambah" className="grid size-10 place-items-center" onClick={() => cart.setQty(l.key, l.qty + 1)}><Plus size={16} /></button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        {!po && store.accept_takeaway && (
          <div className="grid grid-cols-2 gap-2">
            {([["dine_in", "Makan di sini"], ["takeaway", "Bawa pulang"]] as const).map(([v, label]) => (
              <button key={v} type="button" onClick={() => setType(v)} aria-pressed={type === v}
                className={cn("min-h-12 rounded-2xl border font-bold transition", type === v ? "border-brand bg-brand-soft text-brand" : "border-line hover:bg-surface-2")}>
                {label}
              </button>
            ))}
          </div>
        )}

        <input className={field} placeholder={po ? "Nama (wajib)" : "Nama (opsional)"} value={name} onChange={(e) => setName(e.target.value)} required={po} maxLength={60} autoComplete="name" />
        <input className={field} type="tel" inputMode="tel" placeholder={po ? "Nomor WhatsApp (wajib)" : "Nomor WhatsApp untuk struk (disarankan)"} value={phone} onChange={(e) => setPhone(e.target.value)} required={po} maxLength={20} autoComplete="tel" />
        <input className={field} placeholder="Catatan, mis. jangan pedas" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
        {phone && <p className="-mt-2 text-xs text-muted">Struk dikirim ke nomor ini setelah pembayaran diterima, dan kami kabari saat pesanan siap.</p>}

        <fieldset className="grid gap-2">
          <legend className="mb-1 font-bold">Metode pembayaran</legend>
          {methods.length === 0 && <p className="text-sm text-danger">Toko belum mengatur metode pembayaran.</p>}
          <div className="grid grid-cols-2 gap-2">
            {methods.map((m) => (
              <button key={m} type="button" onClick={() => setPay(m)} aria-pressed={pay === m}
                className={cn("rounded-2xl border p-3 text-left transition", pay === m ? "border-brand bg-brand-soft ring-1 ring-brand" : "border-line hover:bg-surface-2")}>
                <span className="block font-bold">{m === "cash" ? "Tunai" : "QRIS"}</span>
                <span className="text-sm text-muted">{m === "cash" ? (po ? "Bayar saat ambil" : "Bayar ke kasir") : (store.qris_dynamic ? "Otomatis terdeteksi" : "Scan QR toko")}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <dl className="grid gap-1 text-sm">
          <div className="flex justify-between text-muted"><dt>Subtotal</dt><dd>{formatRupiah(totals.subtotal)}</dd></div>
          {totals.service > 0 && <div className="flex justify-between text-muted"><dt>Layanan</dt><dd>{formatRupiah(totals.service)}</dd></div>}
          {totals.tax > 0 && <div className="flex justify-between text-muted"><dt>Pajak</dt><dd>{formatRupiah(totals.tax)}</dd></div>}
          <div className="flex items-baseline justify-between pt-1"><dt className="font-bold">Total</dt><dd className="font-display text-2xl font-semibold">{formatRupiah(totals.total)}</dd></div>
        </dl>

        {error && <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-sm font-bold text-danger">{error}</p>}
        <Button type="submit" size="lg" disabled={busy || methods.length === 0 || cart.lines.length === 0}>
          {busy ? "Membuat pesanan..." : "Pesan sekarang"}
        </Button>
      </form>
    </Sheet>
  );
}
