import type { Metadata } from "next";
import QRCode from "qrcode";
import { PrintButton } from "@/components/admin/print-button";
import { ConfirmSubmit, Submit } from "@/components/admin/submit";
import { Field, Notice, PageTitle, Panel, inputCls, type Search } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/session";
import { getStoreSettings } from "@/lib/store";
import { siteUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { createTable, deleteTable, regenerateTable, toggleTable } from "./actions";

export const metadata: Metadata = { title: "Meja dan QR" };

export default async function TablesPage({ searchParams }: { searchParams: Search }) {
  await requireStaff(["owner"]);
  const sp = await searchParams;
  const [store, base, { data }] = await Promise.all([
    getStoreSettings(), siteUrl(),
    (await createClient()).from("dining_tables").select("*").order("label"),
  ]);
  // QR Pre-Order: satu QR untuk seluruh toko. Pelanggan yang scan langsung masuk ke menu pre-order (bukan menu meja).
  const poUrl = `${base}/po`;
  const poSvg = await QRCode.toString(poUrl, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#13201b", light: "#ffffff" } });
  const tables = await Promise.all(
    (data ?? []).map(async (t: { id: string; label: string; token: string; is_active: boolean }) => {
      const url = `${base}/t/${t.token}`;
      const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#13201b", light: "#ffffff" } });
      return { ...t, url, svg };
    }),
  );

  return (
    <>
      <div className="no-print">
        <PageTitle title="Meja dan QR" hint="QR meja untuk makan di tempat (satu QR per meja). QR Pre-Order untuk pesan PO. Cetak lalu tempel; pelanggan scan dan langsung masuk ke menu yang sesuai." />
        <Notice {...sp} />
        <div className="mb-5 flex flex-wrap items-end gap-3">
          <form action={createTable} className="flex flex-wrap items-end gap-2">
            <Field label="Meja baru"><input name="label" required maxLength={20} className={inputCls} placeholder="mis. 9 atau Teras 1" /></Field>
            <Submit>Tambah meja</Submit>
          </form>
          <PrintButton />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3">
        <Panel>
          <p className="text-center text-sm font-bold text-muted">{store.name}</p>
          <p className="text-center font-display text-3xl font-semibold">Pre-Order</p>
          <div className="mx-auto my-2 w-full max-w-48" dangerouslySetInnerHTML={{ __html: poSvg }} />
          <p className="text-center text-xs text-muted">Scan untuk pre-order</p>
          <div className="no-print mt-3 border-t border-line pt-3">
            <p className="break-all text-xs text-muted">{poUrl}</p>
          </div>
        </Panel>
        {tables.map((t) => (
          <Panel key={t.id}>
            <div className={t.is_active ? "" : "opacity-50"}>
              <p className="text-center text-sm font-bold text-muted">{store.name}</p>
              <p className="text-center font-display text-3xl font-semibold">Meja {t.label}</p>
              <div className="mx-auto my-2 w-full max-w-48" dangerouslySetInnerHTML={{ __html: t.svg }} />
              <p className="text-center text-xs text-muted">Scan untuk memesan</p>
            </div>
            <div className="no-print mt-3 grid gap-2 border-t border-line pt-3">
              <p className="break-all text-xs text-muted">{t.url}</p>
              <div className="flex flex-wrap gap-2">
                <form action={toggleTable}>
                  <input type="hidden" name="id" value={t.id} />
                  {!t.is_active && <input type="hidden" name="is_active" value="on" />}
                  <Submit variant="outline" size="sm">{t.is_active ? "Nonaktifkan" : "Aktifkan"}</Submit>
                </form>
                <form action={regenerateTable}><input type="hidden" name="id" value={t.id} /><ConfirmSubmit message="QR lama tidak akan berlaku lagi. Lanjutkan?">QR baru</ConfirmSubmit></form>
                <form action={deleteTable}><input type="hidden" name="id" value={t.id} /><ConfirmSubmit message={`Hapus meja ${t.label}?`}>Hapus</ConfirmSubmit></form>
              </div>
            </div>
          </Panel>
        ))}
      </div>
      {tables.length === 0 && <p className="text-muted">Belum ada meja.</p>}
    </>
  );
}
