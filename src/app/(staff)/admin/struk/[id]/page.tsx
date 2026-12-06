import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Receipt, type ReceiptData } from "@/components/receipt/receipt";
import { Submit } from "@/components/admin/submit";
import { Field, Notice, PageTitle, Panel, inputCls, type Search } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/session";
import { ORDER_TYPE_LABEL, PAYMENT_LABEL, STATUS_LABEL, type OrderStatus } from "@/lib/constants";
import { receiptNumber } from "@/lib/receipt";
import { getStoreSettings } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { dayKey, formatDate, formatDateTime } from "@/lib/time";
import type { OrderWithRelations } from "@/lib/types";
import { addNote, resendReceipt } from "../actions";

export const metadata: Metadata = { title: "Struk" };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EVENT_LABEL: Record<string, string> = { created: "Pesanan dibuat", claimed: "Pelanggan menandai sudah bayar", paid: "Pembayaran lunas", status: "Status berubah", cancelled: "Dibatalkan", note: "Catatan" };

interface Event { id: string; kind: string; from_status: string | null; to_status: string | null; actor_name: string | null; detail: string | null; created_at: string }
interface Log { id: string; kind: string; status: string; detail: string | null; created_at: string }

export default async function ReceiptDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  await requireStaff(["owner"]);
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const [{ data }, { data: events }, { data: logs }, store] = await Promise.all([
    supabase.from("orders").select("*, order_items(*), dining_tables(label)").eq("id", id).maybeSingle(),
    supabase.from("order_events").select("id, kind, from_status, to_status, actor_name, detail, created_at").eq("order_id", id).order("created_at"),
    supabase.from("notification_log").select("id, kind, status, detail, created_at").eq("order_id", id).order("created_at"),
    getStoreSettings(),
  ]);
  if (!data) notFound();
  const order = data as unknown as OrderWithRelations;

  const no = receiptNumber(dayKey(order.paid_at ?? order.created_at), order.order_no);
  const place = order.dining_tables ? `Meja ${order.dining_tables.label}` : ORDER_TYPE_LABEL[order.order_type];
  const receipt: ReceiptData = {
    store: { name: store.name, address: store.address, phone: store.phone, footer: store.receipt_footer },
    order_no: order.order_no, receipt_no: no, place, customer_name: order.customer_name,
    items: order.order_items.map((i) => ({ name: i.name, qty: i.qty, price: i.price, options: (i.options ?? []).map((o) => o.name) })),
    subtotal: order.subtotal, service_fee: order.service_fee, tax: order.tax, total: order.total,
    payment_label: order.payment_method ? PAYMENT_LABEL[order.payment_method] : "-",
    paid_label: order.paid_at ? formatDateTime(order.paid_at) : null,
  };

  // Batas bayar (kolom payment_expires_at, migrasi 0007) dibaca terpisah supaya tidak bergantung pada file types.
  const dueAt = (data as unknown as { payment_expires_at?: string | null }).payment_expires_at ?? null;
  const paidMin = order.paid_at ? Math.max(0, Math.floor((Date.parse(order.paid_at) - Date.parse(order.created_at)) / 60_000)) : null;
  const paidLate = !!(dueAt && order.paid_at && Date.parse(order.paid_at) > Date.parse(dueAt));
  const paidNote = paidMin === null ? "" : ` · ${paidMin < 1 ? "kurang dari 1 menit" : `${paidMin} menit`} setelah dipesan${paidLate ? ", melewati batas bayar" : ""}`;

  // Riwayat perubahan + hasil pengiriman WhatsApp digabung dan diurutkan menurut waktu.
  const timeline = [
    ...((events ?? []) as Event[]).map((e) => ({
      at: e.created_at, id: `e-${e.id}`, tone: e.kind === "cancelled" ? "danger" : e.kind === "note" ? "note" : "plain",
      title: e.kind === "status" && e.to_status ? `${EVENT_LABEL.status}: ${STATUS_LABEL[e.to_status as OrderStatus] ?? e.to_status}` : EVENT_LABEL[e.kind] ?? e.kind,
      who: e.actor_name, detail: e.detail,
    })),
    ...((logs ?? []) as Log[]).map((l) => ({
      at: l.created_at, id: `l-${l.id}`, tone: l.status === "failed" ? "danger" : "plain",
      title: `WhatsApp ${l.kind === "paid" ? "struk lunas" : l.kind === "ready" ? "pesanan siap" : "struk"}: ${l.status === "sent" ? "terkirim" : l.status === "failed" ? "GAGAL" : "dilewati"}`,
      who: "sistem", detail: l.detail,
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  const canResend = order.payment_status === "paid" && !!order.customer_phone;

  return (
    <>
      <Link href="/admin/struk" className="mb-3 inline-block text-sm font-bold text-muted underline">Kembali ke daftar struk</Link>
      <PageTitle title={`Struk ${no}`} hint={`${place} · ${STATUS_LABEL[order.status]}${order.cancel_reason ? ` (${order.cancel_reason})` : ""}`} />
      <Notice {...sp} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <div><Receipt data={receipt} /></div>

        <div className="grid content-start gap-5">
          <Panel title="Data pesanan">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted">Waktu pesan</dt><dd>{formatDateTime(order.created_at)}</dd>
              <dt className="text-muted">Batas bayar</dt><dd>{dueAt ? formatDateTime(dueAt) : "-"}</dd>
              <dt className="text-muted">Dibayar</dt><dd>{order.paid_at ? `${formatDateTime(order.paid_at)} (${order.paid_via === "gateway" ? "otomatis lewat gateway" : "ditandai kasir"})${paidNote}` : "Belum"}</dd>
              <dt className="text-muted">Pelanggan</dt><dd>{order.customer_name ?? "-"}{order.customer_phone ? ` · ${order.customer_phone}` : ""}</dd>
              {order.pickup_date && (<><dt className="text-muted">Pengambilan</dt><dd>{formatDate(order.pickup_date)}</dd></>)}
              {order.note && (<><dt className="text-muted">Catatan pelanggan</dt><dd>{order.note}</dd></>)}
            </dl>
          </Panel>

          <Panel title="Catatan perubahan">
            <p className="mb-3 text-sm text-muted">Dicatat otomatis oleh sistem dan tidak bisa diubah atau dihapus. Pakai ini untuk menelusuri kalau ada kesalahan.</p>
            <ol className="grid gap-3">
              {timeline.map((t) => (
                <li key={t.id} className={`border-l-2 pl-3 ${t.tone === "danger" ? "border-danger" : t.tone === "note" ? "border-brand" : "border-line"}`}>
                  <p className="text-sm font-bold">{t.title}</p>
                  <p className="text-xs text-muted">{formatDateTime(t.at)}{t.who ? ` · ${t.who}` : ""}</p>
                  {t.detail && <p className="mt-0.5 text-sm">{t.detail}</p>}
                </li>
              ))}
            </ol>
          </Panel>

          <Panel title="Tambah catatan">
            <form action={addNote} className="grid gap-3">
              <input type="hidden" name="id" value={order.id} />
              <Field label="Catatan (mis. salah input, pelanggan komplain, refund tunai)">
                <textarea name="text" required maxLength={300} rows={3} className={inputCls} />
              </Field>
              <div><Submit>Simpan catatan</Submit></div>
            </form>
          </Panel>

          <Panel title="Kirim ulang struk ke WhatsApp">
            {canResend ? (
              <form action={resendReceipt} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="id" value={order.id} />
                <p className="text-sm text-muted">Dikirim ke {order.customer_phone}. Hasilnya muncul di catatan perubahan.</p>
                <Submit>Kirim ulang</Submit>
              </form>
            ) : (
              <p className="text-sm text-muted">{order.payment_status !== "paid" ? "Pesanan belum lunas." : "Pelanggan tidak mengisi nomor WhatsApp."}</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
