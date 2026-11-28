import "server-only";
import QRCode from "qrcode";
import type { OrderStatus } from "@/lib/constants";
import { resolveProvider } from "@/lib/payments/provider";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatClock, formatDate, formatDateTime } from "@/lib/time";
import type { OrderType, PaymentMethod } from "@/lib/types";

/** Bentuk pesanan yang aman dikirim ke pelanggan (tanpa data internal). */
export interface PublicOrder {
  order_no: number; order_token: string; status: OrderStatus; payment_status: "unpaid" | "paid";
  payment_method: PaymentMethod | null; payment_claimed: boolean; order_type: OrderType;
  subtotal: number; tax: number; service_fee: number; total: number; customer_name: string | null;
  table_label: string | null; pickup_label: string | null; back_href: string;
  items: { name: string; qty: number; price: number; options: string[] }[];
  /** QRIS dinamis: SVG QR (hanya selama menunggu bayar) dan batas waktunya. */
  qris_svg: string | null; qris_expires_label: string | null; qris_expires_at: string | null;
  paid_label: string | null; paid_via: "manual" | "gateway" | null;
  estimated_ready_at: string | null; estimated_minutes: number | null; estimated_label: string | null;
  /** Hanya true saat PAYMENT_PROVIDER=mock (uji lokal). */
  mock_pay: boolean;
}

/** Pesanan untuk pelanggan. tenantId (toko dari alamat) wajib cocok: token toko lain tidak membuka apa pun. */
export async function getPublicOrder(token: string, tenantId: string): Promise<PublicOrder | null> {
  if (!/^[a-f0-9]{32}$/.test(token)) return null;
  const admin = createAdminClient();
  const { data } = await admin
    .from("orders").select("*, order_items(*), dining_tables(label, token)")
    .eq("order_token", token).eq("tenant_id", tenantId).maybeSingle();
  if (!data) return null;

  const showQr = data.status === "awaiting_payment" && data.payment_method === "qris" && !!data.qris_payload;
  const qrisSvg = showQr ? await QRCode.toString(data.qris_payload, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : null;

  return {
    order_no: data.order_no, order_token: data.order_token, status: data.status,
    payment_status: data.payment_status, payment_method: data.payment_method,
    payment_claimed: data.payment_claimed, order_type: data.order_type,
    subtotal: data.subtotal, tax: data.tax, service_fee: data.service_fee, total: data.total,
    customer_name: data.customer_name,
    table_label: data.dining_tables?.label ?? null,
    pickup_label: data.pickup_date ? formatDate(data.pickup_date) : null,
    back_href: data.dining_tables?.token ? `/t/${data.dining_tables.token}` : "/po",
    items: (data.order_items ?? []).map((i: { name: string; qty: number; price: number; options: { name: string }[] | null }) => ({
      name: i.name, qty: i.qty, price: i.price, options: (i.options ?? []).map((o) => o.name),
    })),
    qris_svg: qrisSvg,
    qris_expires_at: showQr ? data.payment_expires_at : null,
    qris_expires_label: showQr && data.payment_expires_at ? formatClock(data.payment_expires_at) : null,
    paid_label: data.paid_at ? formatDateTime(data.paid_at) : null,
    paid_via: data.paid_via,
    estimated_ready_at: data.estimated_ready_at,
    estimated_minutes: data.estimated_minutes,
    estimated_label: data.estimated_ready_at ? formatClock(data.estimated_ready_at) : null,
    mock_pay: resolveProvider(null) === "mock" && data.payment_method === "qris" && data.status === "awaiting_payment",
  };
}
