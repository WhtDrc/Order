import type { Metadata } from "next";
import { ConfirmSubmit, Submit } from "@/components/admin/submit";
import { Field, Notice, PageTitle, Panel, inputCls, type Search } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime } from "@/lib/time";
import type { PoPeriod } from "@/lib/types";
import { createPeriod, deletePeriod, setPeriodClosed } from "./actions";

export const metadata: Metadata = { title: "Pre-order" };

function statusOf(p: PoPeriod, count: number, now: number) {
  if (p.is_closed_manually) return { label: "Ditutup manual", tone: "text-danger" };
  if (new Date(p.closes_at).getTime() <= now) return { label: "Sudah berakhir", tone: "text-muted" };
  if (new Date(p.opens_at).getTime() > now) return { label: "Belum dibuka", tone: "text-gold" };
  if (p.quota !== null && count >= p.quota) return { label: "Kuota penuh", tone: "text-danger" };
  return { label: "Sedang buka", tone: "text-brand" };
}

export default async function PoAdminPage({ searchParams }: { searchParams: Search }) {
  await requireStaff(["owner"]);
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: periods }, { data: orders }] = await Promise.all([
    supabase.from("po_periods").select("*").order("opens_at", { ascending: false }),
    supabase.from("orders").select("po_period_id").not("po_period_id", "is", null).neq("status", "cancelled"),
  ]);
  const counts = new Map<string, number>();
  for (const o of orders ?? []) counts.set(o.po_period_id, (counts.get(o.po_period_id) ?? 0) + 1);
  const now = Date.now();

  return (
    <>
      <PageTitle title="Pre-order" hint="Atur kapan PO dibuka dan ditutup. Setelah tutup, pelanggan melihat pesan maaf dan diarahkan ke stand." />
      <Notice {...sp} />
      <div className="grid gap-5">
        <Panel title="Buat periode PO">
          <form action={createPeriod} className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Nama PO"><input name="name" required maxLength={60} className={inputCls} placeholder="mis. PO Akhir Pekan" /></Field></div>
            <Field label="Buka" hint="Jam toko"><input name="opens_at" type="datetime-local" required className={inputCls} /></Field>
            <Field label="Tutup" hint="Jam toko"><input name="closes_at" type="datetime-local" required className={inputCls} /></Field>
            <Field label="Tanggal pengambilan"><input name="pickup_date" type="date" className={inputCls} /></Field>
            <Field label="Kuota pesanan" hint="Kosongkan kalau tanpa batas"><input name="quota" type="number" min={1} inputMode="numeric" className={inputCls} /></Field>
            <div className="sm:col-span-2"><Submit>Buat periode</Submit></div>
          </form>
        </Panel>

        <Panel title="Daftar periode">
          {(periods ?? []).length === 0 && <p className="text-muted">Belum ada periode PO.</p>}
          <ul>
            {((periods ?? []) as PoPeriod[]).map((p) => {
              const count = counts.get(p.id) ?? 0;
              const st = statusOf(p, count, now);
              return (
                <li key={p.id} className="border-b border-line py-4 last:border-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-bold">{p.name} <span className={`ml-2 text-sm ${st.tone}`}>{st.label}</span></p>
                      <p className="text-sm text-muted">{formatDateTime(p.opens_at)} sampai {formatDateTime(p.closes_at)}</p>
                      <p className="text-sm text-muted">
                        {p.pickup_date ? `Ambil ${formatDate(p.pickup_date)}. ` : ""}{count} pesanan{p.quota !== null ? ` dari kuota ${p.quota}` : ""}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <form action={setPeriodClosed}>
                        <input type="hidden" name="id" value={p.id} /><input type="hidden" name="closed" value={p.is_closed_manually ? "0" : "1"} />
                        <Submit variant="outline" size="sm">{p.is_closed_manually ? "Buka lagi" : "Tutup sekarang"}</Submit>
                      </form>
                      <form action={deletePeriod}><input type="hidden" name="id" value={p.id} /><ConfirmSubmit message={`Hapus ${p.name}?`}>Hapus</ConfirmSubmit></form>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </>
  );
}
