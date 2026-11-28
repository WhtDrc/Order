import { getStaff } from "@/lib/auth/session";
import { ORDER_TYPE_LABEL, PAYMENT_LABEL, STATUS_LABEL, type OrderStatus } from "@/lib/constants";
import { applyFilter, parseFilter } from "@/lib/order-filters";
import { receiptNumber } from "@/lib/receipt";
import { createClient } from "@/lib/supabase/server";
import { dayKey, formatDateTime } from "@/lib/time";

const MAX_ROWS = 10_000;
const BATCH = 1000;

// Sel yang diawali = + - @ bisa dibaca Excel sebagai rumus. Diberi tanda petik di depan supaya aman.
function cell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replaceAll('"', '""')}"`;
}

export async function GET(request: Request) {
  const staff = await getStaff();
  if (!staff || staff.role !== "owner") return new Response("Tidak punya akses.", { status: 403 });

  const f = parseFilter(Object.fromEntries(new URL(request.url).searchParams));
  const supabase = await createClient();

  const rows: Record<string, unknown>[] = [];
  for (let from = 0; from < MAX_ROWS; from += BATCH) {
    const { data, error } = await applyFilter(
      supabase.from("orders").select("*, order_items(name, qty, price), dining_tables(label)"), f,
    ).order("created_at", { ascending: false }).range(from, from + BATCH - 1);
    if (error) return new Response("Gagal mengambil data.", { status: 500 });
    rows.push(...(data ?? []));
    if (!data || data.length < BATCH) break;
  }

  const head = ["No. struk", "Dibuat", "Dibayar", "Jenis", "Tempat", "Nama", "WhatsApp", "Status", "Cara bayar", "Lunas lewat", "Subtotal", "Layanan", "Pajak", "Total", "Alasan batal", "Item"];
  const lines = [head.map(cell).join(",")];
  for (const o of rows as any[]) { // eslint-disable-line @typescript-eslint/no-explicit-any
    lines.push([
      receiptNumber(dayKey(o.paid_at ?? o.created_at), o.order_no), formatDateTime(o.created_at), o.paid_at ? formatDateTime(o.paid_at) : "",
      ORDER_TYPE_LABEL[o.order_type as keyof typeof ORDER_TYPE_LABEL] ?? o.order_type, o.dining_tables ? `Meja ${o.dining_tables.label}` : "",
      o.customer_name, o.customer_phone, STATUS_LABEL[o.status as OrderStatus] ?? o.status,
      o.payment_method ? PAYMENT_LABEL[o.payment_method as keyof typeof PAYMENT_LABEL] : "", o.paid_via === "gateway" ? "gateway" : o.paid_via === "manual" ? "kasir" : "",
      o.subtotal, o.service_fee, o.tax, o.total, o.cancel_reason,
      (o.order_items ?? []).map((i: { name: string; qty: number }) => `${i.qty}x ${i.name}`).join("; "),
    ].map(cell).join(","));
  }

  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="struk-${f.from}-sampai-${f.to}.csv"`,
      "cache-control": "no-store",
    },
  });
}
