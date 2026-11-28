import type { Metadata } from "next";
import Link from "next/link";
import { Submit } from "@/components/admin/submit";
import { Field, Notice, PageTitle, Panel, inputCls, type Search } from "@/components/admin/ui";
import { requirePlatformAdmin, storeUrl } from "@/lib/platform";
import { createAdminClient } from "@/lib/supabase/admin";
import { createTenant } from "./actions";
import { PlatformShell } from "./shell";

export const metadata: Metadata = { title: "Platform" };
export const dynamic = "force-dynamic";

export default async function PlatformPage({ searchParams }: { searchParams: Search }) {
  await requirePlatformAdmin();
  const sp = await searchParams;
  const { data } = await createAdminClient()
    .from("tenants").select("id, slug, name, is_active, payment_provider, created_at").order("created_at", { ascending: false });
  const tenants = (data ?? []) as { id: string; slug: string; name: string; is_active: boolean; payment_provider: string }[];
  const tenantsWithUrl = await Promise.all(tenants.map(async (t) => ({ ...t, url: await storeUrl(t.slug) })));

  return (
    <PlatformShell>
      <PageTitle title="Toko" hint="Satu database untuk semua toko. Tiap toko punya alamat, akun owner, dan kunci pembayaran sendiri." />
      <Notice {...sp} />
      <div className="grid gap-5">
        <Panel title="Buat toko baru">
          <form action={createTenant} className="grid gap-3 sm:grid-cols-2">
            <Field label="Nama toko"><input name="name" required maxLength={60} className={inputCls} /></Field>
            <Field label="Alamat toko" hint={`Jadi alamat toko (subdomain atau /s/alamat)`}>
              <input name="slug" required minLength={3} maxLength={30} autoCapitalize="none" autoCorrect="off" className={inputCls} placeholder="kopibudi" />
            </Field>
            <Field label="Nama owner"><input name="owner_name" required maxLength={60} className={inputCls} /></Field>
            <Field label="Username owner" hint="Huruf kecil, angka, titik, garis bawah">
              <input name="owner_username" required minLength={3} maxLength={24} autoCapitalize="none" autoCorrect="off" className={inputCls} />
            </Field>
            <Field label="Password awal owner" hint="Minimal 8 karakter. Minta owner menggantinya di Admin, Staf.">
              <input name="owner_password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className={inputCls} />
            </Field>
            <div className="flex items-end"><Submit>Buat toko dan akun owner</Submit></div>
          </form>
        </Panel>

        <Panel title={`Daftar toko (${tenants.length})`}>
          {tenants.length === 0 && <p className="text-muted">Belum ada toko.</p>}
          <ul>
            {tenantsWithUrl.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-3 last:border-0">
                <div>
                  <p className="font-bold">{t.name} {!t.is_active && <span className="ml-1 text-sm font-normal text-danger">nonaktif</span>}</p>
                  <p className="text-sm text-muted">{t.url} · {t.payment_provider === "midtrans" ? "QRIS Midtrans" : "QRIS manual"}</p>
                </div>
                <Link href={`/platform/${t.slug}`} className="text-sm font-bold underline">Kelola</Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </PlatformShell>
  );
}
