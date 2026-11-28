import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TodaySummary } from "@/lib/types";

export function SummaryBar({ summary }: { summary: TodaySummary }) {
  const tiles = [
    { label: "Pendapatan hari ini", value: formatRupiah(summary.revenue), hero: true },
    { label: "Pesanan lunas", value: String(summary.count) },
    { label: "Tunai", value: formatRupiah(summary.cash) },
    { label: "QRIS", value: formatRupiah(summary.qris) },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className={cn("rounded-2xl border p-4", t.hero ? "col-span-2 border-transparent bg-brand text-brand-ink lg:col-span-1" : "border-line bg-surface")}>
          <dt className={cn("text-sm", t.hero ? "opacity-80" : "text-muted")}>{t.label}</dt>
          <dd className="mt-1 font-display text-2xl font-semibold sm:text-3xl">{t.value}</dd>
        </div>
      ))}
    </dl>
  );
}
