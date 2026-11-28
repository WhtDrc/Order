import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmSubmit, Submit } from "@/components/admin/submit";
import { Check, Field, Notice, PageTitle, Panel, inputCls, type Search } from "@/components/admin/ui";
import { requirePlatformAdmin, storeUrl } from "@/lib/platform";
import { createAdminClient } from "@/lib/supabase/admin";
import { SLUG_RE } from "@/lib/tenant";
import { resetOwnerPassword, saveIntegrations, toggleTenant } from "../actions";
import { PlatformShell } from "../shell";

export const metadata: Metadata = { title: "Kelola toko" };
export const dynamic = "force-dynamic";

export default async function TenantPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Search }) {
  await requirePlatformAdmin();
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  if (!SLUG_RE.test(slug)) notFound();

  const admin = createAdminClient();
  const { data: tenant } = await admin.from("tenants").select("id, slug, name, is_active, payment_provider").eq("slug", slug).maybeSingle();
  if (!tenant) notFound();
  const [{ data: integ }, { data: owners }] = await Promise.all([
    admin.from("tenant_integrations").select("*").eq("tenant_id", tenant.id).maybeSingle(),
    admin.from("profiles").select("id, username, full_name, is_active").eq("tenant_id", tenant.id).eq("role", "owner").order("created_at"),
  ]);
  const url = await storeUrl(tenant.slug);
  const filled = (v: unknown) => (v ? "sudah diisi (kosongkan kolom untuk mempertahankan)" : "belum diisi");

  return (
    <PlatformShell>
      <Link href="/platform" className="mb-3 inline-block text-sm font-bold text-muted underline">Kembali ke daftar toko</Link>
      <PageTitle title={tenant.name} hint={url} />
      <Notice {...sp} />
      <div className="grid gap-5">
        <Panel title="Status">
          <form action={toggleTenant} className="flex flex-wrap items-center gap-3">
            <input type="hidden" name="slug" value={tenant.slug} />
            <input type="hidden" name="active" value={tenant.is_active ? "0" : "1"} />
            <p className="text-sm">Toko saat ini <b>{tenant.is_active ? "aktif" : "nonaktif"}</b>.</p>
            {tenant.is_active
              ? <ConfirmSubmit message="Nonaktifkan toko ini? Pelanggan dan staf tidak akan bisa membukanya.">Nonaktifkan</ConfirmSubmit>
              : <Submit>Aktifkan</Submit>}
          </form>
        </Panel>

        <Panel title="Pembayaran dan WhatsApp (kunci milik toko ini)">
          <form action={saveIntegrations} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="slug" value={tenant.slug} />
            <Field label="Mode QRIS" hint="Manual: gambar QRIS toko, kasir cek mutasi. Midtrans: otomatis, pakai akun Midtrans toko ini.">
              <select name="payment_provider" defaultValue={tenant.payment_provider} className={inputCls}>
                <option value="manual">Manual (gambar QRIS)</option>
                <option value="midtrans">Midtrans (otomatis)</option>
              </select>
            </Field>
            <Check name="midtrans_is_production" label="Midtrans mode production" defaultChecked={integ?.midtrans_is_production ?? false} />
            <div className="sm:col-span-2">
              <Field label="Midtrans Server Key" hint={`Status: ${filled(integ?.midtrans_server_key_enc)}. Notification URL di Midtrans toko: ${url}/api/webhooks/midtrans`}>
                <input name="midtrans_server_key" type="password" autoComplete="off" className={inputCls} />
              </Field>
              <Check name="clear_midtrans_key" label="Hapus Server Key yang tersimpan" />
            </div>

            <Field label="WhatsApp otomatis">
              <select name="wa_provider" defaultValue={integ?.wa_provider ?? "none"} className={inputCls}>
                <option value="none">Mati</option>
                <option value="fonnte">Fonnte</option>
                <option value="webhook">Webhook</option>
              </select>
            </Field>
            <Field label="URL webhook WhatsApp" hint="Hanya untuk mode webhook (https)">
              <input name="wa_webhook_url" defaultValue={integ?.wa_webhook_url ?? ""} className={inputCls} />
            </Field>
            <div>
              <Field label="Token Fonnte" hint={`Status: ${filled(integ?.wa_api_token_enc)}`}>
                <input name="wa_api_token" type="password" autoComplete="off" className={inputCls} />
              </Field>
              <Check name="clear_wa_token" label="Hapus token" />
            </div>
            <div>
              <Field label="Secret webhook" hint={`Status: ${filled(integ?.wa_webhook_secret_enc)}`}>
                <input name="wa_webhook_secret" type="password" autoComplete="off" className={inputCls} />
              </Field>
              <Check name="clear_wa_secret" label="Hapus secret" />
            </div>
            <div className="sm:col-span-2"><Submit>Simpan integrasi</Submit></div>
          </form>
          <p className="mt-3 text-xs text-muted">Kunci disimpan terenkripsi dan tidak pernah ditampilkan lagi. Owner toko tidak bisa melihatnya.</p>
        </Panel>

        <Panel title="Owner toko">
          {(owners ?? []).length === 0 && <p className="text-muted">Belum ada owner.</p>}
          <ul>
            {(owners ?? []).map((o: { id: string; username: string; full_name: string; is_active: boolean }) => (
              <li key={o.id} className="border-b border-line py-3 last:border-0">
                <p className="font-bold">{o.full_name} <span className="font-normal text-muted">@{o.username}</span>{!o.is_active && <span className="ml-2 text-sm text-danger">nonaktif</span>}</p>
                <form action={resetOwnerPassword} className="mt-2 flex flex-wrap items-end gap-2">
                  <input type="hidden" name="slug" value={tenant.slug} />
                  <input type="hidden" name="user_id" value={o.id} />
                  <Field label="Password baru"><input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className={inputCls} /></Field>
                  <Submit>Ganti password</Submit>
                </form>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </PlatformShell>
  );
}
