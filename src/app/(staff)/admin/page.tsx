import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle, Panel } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/session";
import { PAYMENT_LABEL } from "@/lib/constants";
import { formatRupiah } from "@/lib/format";
import { receiptNumber } from "@/lib/receipt";
import { createClient } from "@/lib/supabase/server";
import { dayKey, formatDate, formatDateTime, shortDay, startOfDayISO } from "@/lib/time";

export const metadata: Metadata = { title: "Laporan" };

interface Row { id: string; order_no: number; total: number; paid_at: string; payment_method: string | null; order_items: { name: string; qty: number }[] }
interface DayTotal { total: number; count: number; cash: number; qris: number }

const SHOW_MAX = 100;
const payLabel = (m: string | null) => (m ? ((PAYMENT_LABEL as unknown as Record<string, string>)[m] ?? m) : "-");

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ tanggal?: string }> }) {
  await requireStaff(["owner"]);
  const { tanggal } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders").select("id, order_no, total, paid_at, payment_method, order_items(name, qty)")
    .eq("payment_status", "paid").neq("status", "cancelled").gte("paid_at", startOfDayISO(6));
  const rows = (data ?? []) as unknown as Row[];

  const days = Array.from({ length: 7 }, (_, i) => dayKey(new Date(Date.now() - (6 - i) * 86_400_000).toISOString()));
  const byDay = new Map<string, DayTotal>(days.map((d) => [d, { total: 0, count: 0, cash: 0, qris: 0 }]));
  const top = new Map<string, number>();
  const today = days[6];

  for (const r of rows) {
    const d = byDay.get(dayKey(r.paid_at));
    if (d) {
      d.total += r.total; d.count += 1;
      if (r.payment_method === "cash") d.cash += r.total;
      if (r.payment_method === "qris") d.qris += r.total;
    }
    for (const it of r.order_items) top.set(it.name, (top.get(it.name) ?? 0) + it.qty);
  }

  // Hari yang dipilih lewat ?tanggal=YYYY-MM-DD (hanya 7 hari yang ada di grafik). Bawaan: hari ini.
  const selected = tanggal && byDay.has(tanggal) ? tanggal : today;
  const sel = byDay.get(selected)!;
  const isToday = selected === today;
  const dayRows = rows
    .filter((r) => dayKey(r.paid_at) === selected)
    .sort((a, b) => Date.parse(b.paid_at) - Date.parse(a.paid_at));

  const week = [...byDay.values()].reduce((a, d) => a + d.total, 0);
  const max = Math.max(1, ...[...byDay.values()].map((d) => d.total));
  const best = [...top.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const when = isToday ? "hari ini" : formatDate(selected);

  const tiles = [
    [`Pendapatan ${when}`, formatRupiah(sel.total)], [`Pesanan lunas ${when}`, String(sel.count)],
    ["Tunai", formatRupiah(sel.cash)], ["QRIS", formatRupiah(sel.qris)],
  ];

  return (
    <>
      <PageTitle title="Laporan" hint="Dihitung dari pesanan yang sudah lunas dan tidak dibatalkan. Klik salah satu hari di grafik untuk melihat rinciannya." />
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(([label, value], i) => (
          <div key={label} className={`rounded-2xl border p-4 ${i === 0 ? "col-span-2 border-transparent bg-brand text-brand-ink lg:col-span-1" : "border-line bg-surface"}`}>
            <dt className={`text-sm ${i === 0 ? "opacity-80" : "text-muted"}`}>{label}</dt>
            <dd className="mt-1 font-display text-2xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-5 grid gap-5 lg:grid-cols-[3fr_2fr]">
        <Panel title="7 hari terakhir">
          <p className="mb-3 text-sm text-muted">Total {formatRupiah(week)}</p>
          <div className="flex h-44 items-end gap-2">
            {days.map((d) => {
              const v = byDay.get(d)!;
              const active = d === selected;
              return (
                <Link
                  key={d}
                  href={`/admin?tanggal=${d}`}
                  scroll={false}
                  aria-current={active ? "date" : undefined}
                  aria-label={`Lihat rincian ${formatDate(d)}: ${formatRupiah(v.total)}`}
                  className={`flex h-full flex-1 flex-col items-center justify-end gap-1 rounded-lg px-0.5 pb-1 transition ${active ? "bg-brand/10" : "hover:bg-brand/5"}`}
                >
                  <span className="text-[0.65rem] text-muted">{v.total ? formatRupiah(v.total).replace("Rp", "").trim() : ""}</span>
                  <div className="w-full rounded-t-lg bg-brand" style={{ height: `${Math.max(2, (v.total / max) * 100)}%`, opacity: active ? 1 : 0.55 }} />
                  <span className={`text-xs ${active ? "font-extrabold" : "font-bold"}`}>{shortDay(d)}</span>
                </Link>
              );
            })}
          </div>
        </Panel>
        <Panel title="Menu terlaris (7 hari)">
          {best.length === 0 ? <p className="text-muted">Belum ada penjualan.</p> : (
            <ol className="grid gap-2">
              {best.map(([name, qty], i) => (
                <li key={name} className="flex items-center gap-3">
                  <span className="grid size-7 place-items-center rounded-full bg-champagne/30 text-sm font-bold">{i + 1}</span>
                  <span className="flex-1 font-bold">{name}</span>
                  <span className="text-muted">{qty} porsi</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <div className="mt-5">
        <Panel title={`Rincian ${isToday ? "hari ini" : formatDate(selected)}`}>
          <dl className="mb-4 grid grid-cols-3 gap-3 text-sm">
            <div><dt className="text-muted">Total</dt><dd className="font-display text-lg font-semibold">{formatRupiah(sel.total)}</dd></div>
            <div><dt className="text-muted">Pesanan lunas</dt><dd className="font-display text-lg font-semibold">{sel.count}</dd></div>
            <div><dt className="text-muted">Rata-rata per pesanan</dt><dd className="font-display text-lg font-semibold">{formatRupiah(sel.count ? Math.round(sel.total / sel.count) : 0)}</dd></div>
          </dl>
          {dayRows.length === 0 ? (
            <p className="text-muted">Belum ada pesanan lunas pada hari ini.</p>
          ) : (
            <>
              <ul className="divide-y divide-line">
                {dayRows.slice(0, SHOW_MAX).map((r) => (
                  <li key={r.id}>
                    <Link href={`/admin/struk/${r.id}`} className="flex items-center gap-3 rounded-lg px-1 py-2.5 hover:bg-brand/5">
                      <span className="font-bold">{receiptNumber(dayKey(r.paid_at), r.order_no)}</span>
                      <span className="flex-1 text-sm text-muted">{payLabel(r.payment_method)} · {formatDateTime(r.paid_at)}</span>
                      <span className="font-bold">{formatRupiah(r.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {dayRows.length > SHOW_MAX && <p className="mt-3 text-sm text-muted">Menampilkan {SHOW_MAX} dari {dayRows.length} pesanan. Daftar lengkap ada di menu Struk.</p>}
            </>
          )}
        </Panel>
      </div>
    </>
  );
}
