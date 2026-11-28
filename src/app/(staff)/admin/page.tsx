import type { Metadata } from "next";
import { PageTitle, Panel } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/session";
import { formatRupiah } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { dayKey, shortDay, startOfDayISO } from "@/lib/time";

export const metadata: Metadata = { title: "Laporan" };

interface Row { total: number; paid_at: string; payment_method: string | null; order_items: { name: string; qty: number }[] }

export default async function ReportPage() {
  await requireStaff(["owner"]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders").select("total, paid_at, payment_method, order_items(name, qty)")
    .eq("payment_status", "paid").neq("status", "cancelled").gte("paid_at", startOfDayISO(6));
  const rows = (data ?? []) as unknown as Row[];

  const days = Array.from({ length: 7 }, (_, i) => dayKey(new Date(Date.now() - (6 - i) * 86_400_000).toISOString()));
  const byDay = new Map(days.map((d) => [d, { total: 0, count: 0 }]));
  const top = new Map<string, number>();
  const today = days[6];
  let cash = 0, qris = 0;

  for (const r of rows) {
    const key = dayKey(r.paid_at);
    const d = byDay.get(key);
    if (d) { d.total += r.total; d.count += 1; }
    if (key === today) { if (r.payment_method === "cash") cash += r.total; if (r.payment_method === "qris") qris += r.total; }
    for (const it of r.order_items) top.set(it.name, (top.get(it.name) ?? 0) + it.qty);
  }

  const t = byDay.get(today)!;
  const week = [...byDay.values()].reduce((a, d) => a + d.total, 0);
  const max = Math.max(1, ...[...byDay.values()].map((d) => d.total));
  const best = [...top.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  const tiles = [
    ["Pendapatan hari ini", formatRupiah(t.total)], ["Pesanan lunas hari ini", String(t.count)],
    ["Tunai", formatRupiah(cash)], ["QRIS", formatRupiah(qris)],
  ];

  return (
    <>
      <PageTitle title="Laporan" hint="Dihitung dari pesanan yang sudah lunas dan tidak dibatalkan." />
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
              return (
                <div key={d} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-[0.65rem] text-muted">{v.total ? formatRupiah(v.total).replace("Rp", "").trim() : ""}</span>
                  <div className="w-full rounded-t-lg bg-brand" style={{ height: `${Math.max(2, (v.total / max) * 100)}%`, opacity: d === today ? 1 : 0.55 }} />
                  <span className="text-xs font-bold">{shortDay(d)}</span>
                </div>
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
    </>
  );
}
