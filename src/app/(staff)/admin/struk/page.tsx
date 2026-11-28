import type { Metadata } from "next";
import Link from "next/link";
import { Field, PageTitle, Panel, inputCls } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/session";
import { ORDER_TYPE_LABEL, PAYMENT_LABEL, STATUS_LABEL, type OrderStatus } from "@/lib/constants";
import { formatRupiah } from "@/lib/format";
import { PAGE_SIZE, applyFilter, filterQuery, parseFilter } from "@/lib/order-filters";
import { receiptNumber } from "@/lib/receipt";
import { createClient } from "@/lib/supabase/server";
import { dayKey, formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Struk dan riwayat" };
export const dynamic = "force-dynamic";

interface Row {
  id: string; order_no: number; created_at: string; paid_at: string | null; status: OrderStatus; payment_status: string;
  payment_method: "cash" | "qris" | null; order_type: keyof typeof ORDER_TYPE_LABEL; customer_name: string | null; total: number;
  dining_tables: { label: string } | null;
}

export default async function ReceiptsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff(["owner"]);
  const f = parseFilter(await searchParams);
  const supabase = await createClient();

  const from = (f.page - 1) * PAGE_SIZE;
  const { data, count } = await applyFilter(
    supabase.from("orders")
      .select("id, order_no, created_at, paid_at, status, payment_status, payment_method, order_type, customer_name, total, dining_tables(label)", { count: "exact" }),
    f,
  ).order("created_at", { ascending: false }).range(from, from + PAGE_SIZE - 1);

  const rows = (data ?? []) as Row[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const link = (page: number) => `/admin/struk?${filterQuery(f, { page: String(page) })}`;

  return (
    <>
      <PageTitle title="Struk dan riwayat" hint="Semua struk penjualan tersimpan di sini: makan di tempat dan pre-order. Buka satu struk untuk melihat catatan perubahannya." />

      <Panel>
        <form className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6" action="/admin/struk">
          <Field label="Dari"><input type="date" name="from" defaultValue={f.from} className={inputCls} /></Field>
          <Field label="Sampai"><input type="date" name="to" defaultValue={f.to} className={inputCls} /></Field>
          <Field label="Status">
            <select name="status" defaultValue={f.status} className={inputCls}>
              <option value="paid">Lunas</option><option value="cancelled">Dibatalkan</option>
              <option value="unpaid">Belum dibayar</option><option value="all">Semua</option>
            </select>
          </Field>
          <Field label="Jenis">
            <select name="type" defaultValue={f.type} className={inputCls}>
              <option value="">Semua</option><option value="dine_in">Makan di sini</option>
              <option value="takeaway">Bawa pulang</option><option value="preorder">Pre-order</option>
            </select>
          </Field>
          <Field label="Cari nomor / nama"><input name="q" defaultValue={f.q} maxLength={40} className={inputCls} placeholder="mis. 12 atau Budi" /></Field>
          <div className="flex items-end gap-2">
            <button className="min-h-12 rounded-full bg-brand px-5 font-bold text-brand-ink">Tampilkan</button>
          </div>
        </form>
      </Panel>

      <div className="my-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">{total} struk ditemukan.</p>
        <a href={`/admin/struk/export?${filterQuery(f)}`} className="inline-flex min-h-12 items-center rounded-full border border-line px-5 text-sm font-bold">Unduh CSV (Excel)</a>
      </div>

      <div className="grid gap-2">
        {rows.length === 0 && <p className="rounded-2xl border border-line bg-surface p-5 text-muted">Tidak ada struk pada pilihan ini.</p>}
        {rows.map((o) => (
          <Link key={o.id} href={`/admin/struk/${o.id}`} className="grid gap-1 rounded-2xl border border-line bg-surface p-4 transition hover:border-brand sm:grid-cols-[1.2fr_1.5fr_1fr_auto] sm:items-center sm:gap-4">
            <div>
              <p className="font-bold">{receiptNumber(dayKey(o.paid_at ?? o.created_at), o.order_no)}</p>
              <p className="text-xs text-muted">{formatDateTime(o.created_at)}</p>
            </div>
            <p className="text-sm">{o.customer_name ?? "Tanpa nama"} · {o.dining_tables ? `Meja ${o.dining_tables.label}` : ORDER_TYPE_LABEL[o.order_type]}</p>
            <p className="text-sm text-muted">{o.payment_method ? PAYMENT_LABEL[o.payment_method] : "-"} · {STATUS_LABEL[o.status]}</p>
            <p className="font-display text-lg font-semibold sm:text-right">{formatRupiah(o.total)}</p>
          </Link>
        ))}
      </div>

      {pages > 1 && (
        <nav aria-label="Halaman" className="mt-4 flex items-center justify-between text-sm font-bold">
          {f.page > 1 ? <Link href={link(f.page - 1)} className="underline">Sebelumnya</Link> : <span />}
          <span className="text-muted">Halaman {f.page} dari {pages}</span>
          {f.page < pages ? <Link href={link(f.page + 1)} className="underline">Berikutnya</Link> : <span />}
        </nav>
      )}
    </>
  );
}
