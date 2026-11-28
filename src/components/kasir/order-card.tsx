"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Banknote, CalendarClock, Check, ChefHat, Clock, MessageCircle, QrCode, StickyNote, X, type LucideIcon } from "lucide-react";
import { advanceKitchen, cancelOrder, markPaid } from "@/app/(staff)/kasir/actions";
import { Button } from "@/components/ui/button";
import { CANCEL_REASONS, CAN_HANDLE_PAYMENT, ORDER_TYPE_LABEL, PAYMENT_LABEL, PAYMENT_WAIT_WARN_MINUTES, type Role } from "@/lib/constants";
import { formatRupiah, formatWait, minutesSince } from "@/lib/format";
import { normalizePhone } from "@/lib/phone";
import { buildReceipt } from "@/lib/receipt";
import { useNow } from "@/hooks/use-now";
import { cn } from "@/lib/utils";
import type { ActionResult, OrderWithRelations } from "@/lib/types";

export interface CardStore { name: string; receipt_footer: string; address: string | null; phone: string | null }

const tones = { neutral: "bg-line/60 text-ink", brand: "bg-brand/15 text-brand", gold: "bg-champagne/30 text-ink" } as const;

function Badge({ tone, icon: Icon, children }: { tone: keyof typeof tones; icon?: LucideIcon; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold", tones[tone])}>
      {Icon && <Icon size={14} />}
      {children}
    </span>
  );
}

const pickup = (date: string) => new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

export function OrderCard({ order, role, store, onCompleted }: { order: OrderWithRelations; role: Role; store: CardStore; onCompleted?: (order: OrderWithRelations) => void }) {
  const now = useNow();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const canPay = CAN_HANDLE_PAYMENT.includes(role);
  const paid = order.payment_status === "paid";
  const waited = now === null ? null : minutesSince(order.created_at, now);
  const late = order.status === "awaiting_payment" && order.order_type !== "preorder" && waited !== null && waited >= PAYMENT_WAIT_WARN_MINUTES;
  const place = order.dining_tables ? `Meja ${order.dining_tables.label}` : ORDER_TYPE_LABEL[order.order_type];
  const autoQris = order.payment_method === "qris" && !!order.payment_ref; // QRIS dinamis: lunas terdeteksi otomatis
  const target = order.estimated_ready_at ? new Date(order.estimated_ready_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : null;

  function run(action: () => Promise<ActionResult>, onOk?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.error);
      else onOk?.();
      setCancelling(false);
    });
  }

  const phone = order.customer_phone ? normalizePhone(order.customer_phone) : null;
  const waLink = phone && paid
    ? `https://wa.me/${phone}?text=${encodeURIComponent(
        buildReceipt(store.name, store.receipt_footer, { ...order, place, pickup_label: order.pickup_date ? pickup(order.pickup_date) : null }, order.order_items),
      )}`
    : null;

  return (
    <article aria-busy={pending} className={cn("rounded-2xl border bg-surface p-4 shadow-sm transition", late ? "border-danger/50" : "border-line", pending && "opacity-60")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-4xl font-semibold leading-none">#{order.order_no}</p>
          <p className="mt-1.5 truncate font-bold">{place}{order.customer_name ? `, ${order.customer_name}` : ""}</p>
        </div>
        <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-sm font-bold", late ? "bg-danger/15 text-danger" : "bg-line/60 text-muted")}>
          <Clock size={14} />{waited === null ? "..." : formatWait(waited)}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Badge tone={paid ? "brand" : "neutral"} icon={order.payment_method === "qris" ? QrCode : Banknote}>
          {order.payment_method ? PAYMENT_LABEL[order.payment_method] : "Belum dipilih"}{paid && (order.paid_via === "gateway" ? ", lunas otomatis" : ", lunas")}
        </Badge>
        {order.status === "preparing" && target && <Badge tone="gold" icon={Clock}>Target siap {target}</Badge>}
        {order.order_type === "preorder" && order.pickup_date && <Badge tone="gold" icon={CalendarClock}>Ambil {pickup(order.pickup_date)}</Badge>}
        {order.payment_claimed && !paid && <Badge tone="gold">Pelanggan bilang sudah bayar, cek mutasi</Badge>}
      </div>

      <ul className="mt-3 grid gap-2.5 border-t border-line pt-3">
        {order.order_items.map((item) => (
          <li key={item.id} className="flex gap-3">
            <span className="min-w-9 font-display text-lg font-semibold">{item.qty}×</span>
            <div className="min-w-0">
              <p className="font-bold leading-snug">{item.name}</p>
              {(item.options ?? []).length > 0 && <p className="text-sm text-muted">{item.options.map((o) => o.name).join(", ")}</p>}
              {item.note && <p className="text-sm text-muted">{item.note}</p>}
            </div>
          </li>
        ))}
      </ul>

      {order.note && (
        <p className="mt-3 flex gap-2 rounded-xl bg-champagne/25 p-3 text-sm font-bold"><StickyNote size={16} className="mt-0.5 shrink-0" />{order.note}</p>
      )}

      <div className="mt-4 grid gap-3 border-t border-line pt-3">
        <div className="flex items-baseline justify-between">
          <span className="text-muted">Total</span>
          <span className="font-display text-2xl font-semibold">{formatRupiah(order.total)}</span>
        </div>
        {error && <p role="alert" className="text-sm font-bold text-danger">{error}</p>}

        {cancelling ? (
          <div className="grid gap-2">
            <p className="text-sm font-bold">Alasan pembatalan</p>
            <div className="flex flex-wrap gap-2">
              {CANCEL_REASONS.map((r) => (
                <Button key={r} size="sm" variant="outline" disabled={pending} onClick={() => run(() => cancelOrder(order.id, r))}>{r}</Button>
              ))}
            </div>
            <Button size="sm" variant="ghost" onClick={() => setCancelling(false)}>Kembali</Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {canPay && order.status !== "ready" && (
              <Button variant="outline" aria-label="Batalkan pesanan" disabled={pending} onClick={() => setCancelling(true)}><X size={18} /></Button>
            )}
            {waLink && (
              <a href={waLink} target="_blank" rel="noreferrer" aria-label="Kirim struk lewat WhatsApp"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-line px-4 font-bold"><MessageCircle size={18} />Struk</a>
            )}
            {order.status === "awaiting_payment" && canPay && !autoQris && (
              <Button className="min-w-40 flex-1" disabled={pending} onClick={() => run(() => markPaid(order.id))}><Check size={18} />Tandai lunas</Button>
            )}
            {order.status === "awaiting_payment" && autoQris && (
              <p className="min-w-40 flex-1 self-center text-sm font-bold text-muted">Menunggu pembayaran QRIS, terdeteksi otomatis.</p>
            )}
            {order.status === "awaiting_payment" && autoQris && role === "owner" && (
              <Button variant="outline" size="sm" disabled={pending} onClick={() => run(() => markPaid(order.id))}>Konfirmasi manual</Button>
            )}
            {order.status === "preparing" && (
              <Button variant="gold" className="min-w-40 flex-1" disabled={pending} onClick={() => run(() => advanceKitchen(order.id, "ready"))}><ChefHat size={18} />Tandai siap</Button>
            )}
            {order.status === "ready" && (
              <Button className="min-w-40 flex-1" disabled={pending} onClick={() => run(() => advanceKitchen(order.id, "completed"), () => onCompleted?.(order))}><Check size={18} />Selesai, sudah diambil</Button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
