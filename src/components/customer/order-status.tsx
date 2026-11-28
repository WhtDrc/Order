"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, Check, Clock, MapPin, PartyPopper } from "lucide-react";
import { Receipt } from "@/components/receipt/receipt";
import { Button } from "@/components/ui/button";
import { ORDER_TYPE_LABEL, PAYMENT_LABEL, STATUS_LABEL } from "@/lib/constants";
import { formatRupiah } from "@/lib/format";
import { useNow } from "@/hooks/use-now";
import type { PublicOrder } from "@/lib/public-order";
import { cn } from "@/lib/utils";

const STEPS = ["awaiting_payment", "preparing", "ready", "completed"] as const;
const STEP_LABEL = ["Bayar", "Disiapkan", "Siap", "Selesai"];

export interface StatusStore {
  name: string; qris_image_url: string | null; phone: string | null; address: string | null; receipt_footer: string;
}

export function OrderStatusView({ initial, store }: { initial: PublicOrder; store: StatusStore }) {
  const [order, setOrder] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const now = useNow();
  const final = order.status === "completed" || order.status === "cancelled";
  const step = STEPS.indexOf(order.status as (typeof STEPS)[number]);

  const refresh = async () => {
    if (document.hidden) return; // tab di latar belakang tidak perlu memuat ulang
    try {
      const res = await fetch(`/api/orders/${order.order_token}`, { cache: "no-store" });
      if (res.ok) setOrder((await res.json()) as PublicOrder);
    } catch { /* jaringan putus sebentar, coba lagi di putaran berikutnya */ }
  };

  // Polling: status, pembayaran otomatis (webhook), dan estimasi terbarui sendiri.
  useEffect(() => {
    if (final) return;
    const id = setInterval(refresh, 6000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [final, order.order_token]);

  async function post(url: string, body?: unknown) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError((data as { error?: string }).error ?? "Gagal memproses.");
      else if ("order_no" in data) setOrder(data as PublicOrder);
      else await refresh();
    } catch {
      setError("Koneksi bermasalah. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  const waiting = order.status === "awaiting_payment";
  const po = order.order_type === "preorder";
  const dynamicQr = waiting && order.payment_method === "qris" && !!order.qris_svg;

  // Perkiraan waktu siap (menit lagi + bar kemajuan) dihitung dari jam perangkat.
  let remaining: number | null = null;
  let progress = 0;
  if (order.status === "preparing" && order.estimated_ready_at && now !== null) {
    const ready = new Date(order.estimated_ready_at).getTime();
    const start = ready - (order.estimated_minutes ?? 0) * 60_000;
    remaining = Math.ceil((ready - now) / 60_000);
    progress = Math.min(1, Math.max(0.04, (now - start) / Math.max(1, ready - start)));
  }

  const place = order.table_label ? `Meja ${order.table_label}` : ORDER_TYPE_LABEL[order.order_type];

  return (
    <div className="mx-auto min-h-dvh w-full max-w-lg px-5 pb-12 pt-[max(2rem,env(safe-area-inset-top))]">
      <p className="text-sm font-bold text-muted">{store.name}</p>
      <h1 className="mt-1 font-display text-6xl font-semibold leading-none">#{order.order_no}</h1>
      <div className="my-4 h-px bg-linear-to-r from-champagne to-transparent" />

      <p className={cn("text-lg font-bold", order.status === "cancelled" ? "text-danger" : "text-gold")}>{STATUS_LABEL[order.status]}</p>
      {order.status !== "cancelled" && (
        <ol className="mt-4 grid grid-cols-4 gap-2" aria-label="Tahap pesanan">
          {STEP_LABEL.map((label, i) => (
            <li key={label} className={cn("border-t-[3px] pt-2 text-xs font-bold", i <= step ? "border-champagne text-ink" : "border-line text-muted")}>{label}</li>
          ))}
        </ol>
      )}

      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        {order.table_label && <span className="inline-flex items-center gap-1.5"><MapPin size={14} />Meja {order.table_label}</span>}
        {po && order.pickup_label && <span className="inline-flex items-center gap-1.5"><CalendarClock size={14} />Ambil {order.pickup_label}</span>}
      </div>

      {waiting && (
        <section className="mt-6 rounded-3xl border border-line bg-surface p-5 text-center">
          {dynamicQr ? (
            <>
              <h2 className="text-xl font-semibold">Scan QRIS untuk membayar</h2>
              <div className="mx-auto my-4 w-full max-w-64 rounded-2xl bg-white p-3 [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: order.qris_svg ?? "" }} />
              <p className="text-muted">Bayar tepat <b className="text-ink">{formatRupiah(order.total)}</b> lewat e-wallet atau m-banking apa pun.</p>
              {order.qris_expires_label && <p className="mt-1 text-sm text-muted">QR berlaku sampai pukul {order.qris_expires_label}.</p>}
              <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand-soft px-4 py-2 text-sm font-bold text-brand">
                <span className="size-2 animate-pulse rounded-full bg-brand" />Menunggu pembayaran, terdeteksi otomatis
              </p>
              {order.mock_pay && (
                <Button className="mt-4 w-full" variant="outline" disabled={busy} onClick={() => post("/api/dev/simulate-payment", { token: order.order_token })}>
                  Simulasikan pembayaran (mode uji)
                </Button>
              )}
            </>
          ) : order.payment_method === "qris" ? (
            <>
              <h2 className="text-xl font-semibold">Scan QRIS toko</h2>
              {store.qris_image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={store.qris_image_url} alt="QRIS toko" className="mx-auto my-4 w-full max-w-64 rounded-2xl bg-white p-2" />
              ) : (
                <p className="my-4 text-muted">QRIS belum diatur. Silakan bayar ke kasir.</p>
              )}
              <p className="text-muted">Bayar tepat <b className="text-ink">{formatRupiah(order.total)}</b> lewat e-wallet atau m-banking apa pun.</p>
              <Button className="mt-4 w-full" variant="gold" size="lg" disabled={busy || order.payment_claimed} onClick={() => post(`/api/orders/${order.order_token}/claim`)}>
                {order.payment_claimed ? "Menunggu kasir mengecek" : "Saya sudah bayar"}
              </Button>
            </>
          ) : (
            <>
              <h2 className="text-xl font-semibold">{po ? "Bayar tunai saat ambil" : "Bayar tunai ke kasir"}</h2>
              <p className="mt-2 text-muted">
                {po ? "Tunjukkan" : "Sebutkan"} nomor <b className="text-ink">#{order.order_no}</b> dan total <b className="text-ink">{formatRupiah(order.total)}</b>. Setelah kasir menerima, pesanan diproses.
              </p>
            </>
          )}
        </section>
      )}

      {order.status === "preparing" && (
        <>
          <p className="mt-6 flex items-center gap-2 rounded-2xl bg-success/15 px-4 py-3 font-bold text-success">
            <Check size={20} />Pembayaran diterima{order.paid_via === "gateway" ? " otomatis" : ""}.
          </p>
          {order.estimated_label ? (
            <section className="mt-3 rounded-3xl border border-line bg-surface p-5" aria-live="polite">
              <p className="inline-flex items-center gap-2 text-sm font-bold text-muted"><Clock size={16} />Perkiraan siap</p>
              <p className="mt-1 font-display text-5xl font-semibold leading-none">{order.estimated_label}</p>
              <p className="mt-2 text-muted">
                {remaining === null ? "Sedang dihitung..." : remaining > 0 ? `Sekitar ${remaining} menit lagi.` : "Sebentar lagi, dapur sedang menyelesaikannya."}
              </p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-champagne transition-[width] duration-700" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
              <p className="mt-3 text-xs text-muted">Perkiraan bergantung pada antrean dapur dan bisa bergeser sedikit.</p>
            </section>
          ) : po && order.pickup_label ? (
            <p className="mt-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-muted">Pesanan kamu siap diambil pada <b className="text-ink">{order.pickup_label}</b>.</p>
          ) : null}
        </>
      )}

      {order.status === "ready" && (
        <p className="mt-6 flex items-center gap-2 rounded-2xl bg-success/15 px-4 py-4 font-bold text-success"><Check size={20} />Pesanan kamu sudah siap, silakan diambil.</p>
      )}
      {order.status === "cancelled" && <p className="mt-6 rounded-2xl bg-danger/10 px-4 py-4 text-sm font-bold text-danger">Pesanan ini dibatalkan. Jika sudah membayar, hubungi kasir{store.phone ? ` di ${store.phone}` : ""}.</p>}

      {order.status === "completed" ? (
        <section className="mt-6">
          <p className="mb-3 flex items-center gap-2 font-bold"><PartyPopper size={20} className="text-gold" />Pesanan selesai. Ini struk kamu.</p>
          <Receipt
            data={{
              store: { name: store.name, address: store.address, phone: store.phone, footer: store.receipt_footer },
              order_no: order.order_no, place, customer_name: order.customer_name, items: order.items,
              subtotal: order.subtotal, service_fee: order.service_fee, tax: order.tax, total: order.total,
              payment_label: order.payment_method ? PAYMENT_LABEL[order.payment_method] : "-", paid_label: order.paid_label,
            }}
          />
        </section>
      ) : (
        <section className="mt-6 rounded-3xl border border-line bg-surface p-5">
          <ul className="grid">
            {order.items.map((it, i) => (
              <li key={i} className="flex justify-between gap-3 border-b border-line py-3">
                <span><b>{it.qty}×</b> {it.name}{it.options.length > 0 && <span className="block text-sm text-muted">{it.options.join(", ")}</span>}</span>
                <span>{formatRupiah(it.price * it.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 grid gap-1 text-sm text-muted">
            {order.service_fee > 0 && <div className="flex justify-between"><dt>Layanan</dt><dd>{formatRupiah(order.service_fee)}</dd></div>}
            {order.tax > 0 && <div className="flex justify-between"><dt>Pajak</dt><dd>{formatRupiah(order.tax)}</dd></div>}
          </dl>
          <div className="mt-2 flex items-baseline justify-between"><span className="font-bold">Total</span><span className="font-display text-2xl font-semibold">{formatRupiah(order.total)}</span></div>
        </section>
      )}

      {error && <p role="alert" className="mt-4 text-sm font-bold text-danger">{error}</p>}
      <div className="no-print mt-6 grid gap-2">
        {waiting && <Button variant="outline" disabled={busy} onClick={() => post(`/api/orders/${order.order_token}/cancel`)}>Batalkan pesanan</Button>}
        <Link href={order.back_href} className="inline-flex min-h-12 items-center justify-center rounded-full border border-line font-bold">Pesan lagi</Link>
      </div>
    </div>
  );
}
