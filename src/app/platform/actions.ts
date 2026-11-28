"use server";

import { notFound, redirect } from "next/navigation";
import { done, fail, flag, str } from "@/lib/admin";
import { USERNAME_RE, normalizeUsername, usernameToEmail } from "@/lib/auth/username";
import { isPlatformAdminEmail, requirePlatformAdmin } from "@/lib/platform";
import { encryptSecret } from "@/lib/secrets";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { RESERVED_SLUGS, SLUG_RE, forgetTenant, isPlatformHost } from "@/lib/tenant";

const HOME = "/platform";
const UUID = /^[0-9a-f-]{36}$/i;

// Semua aksi di sini memakai service role, jadi WAJIB diawali requirePlatformAdmin().

export async function platformLogin(fd: FormData) {
  if (!(await isPlatformHost())) notFound();
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user || !isPlatformAdminEmail(data.user.email)) {
    if (data?.user) await supabase.auth.signOut();
    redirect("/platform/login?e=1");
  }
  redirect(HOME);
}

export async function platformLogout() {
  await (await createClient()).auth.signOut();
  redirect("/platform/login");
}

export async function createTenant(fd: FormData) {
  await requirePlatformAdmin();
  const name = str(fd, "name");
  const slug = str(fd, "slug").toLowerCase();
  const ownerName = str(fd, "owner_name");
  const username = normalizeUsername(str(fd, "owner_username"));
  const password = String(fd.get("owner_password") ?? "");

  if (!name || name.length > 60) fail(HOME, "Nama toko 1-60 karakter.");
  if (!SLUG_RE.test(slug) || RESERVED_SLUGS.includes(slug)) fail(HOME, "Alamat toko 3-30 karakter: huruf kecil, angka, strip, dan tidak boleh kata yang dicadangkan.");
  if (!ownerName || ownerName.length > 60) fail(HOME, "Nama owner 1-60 karakter.");
  if (!USERNAME_RE.test(username)) fail(HOME, "Username owner 3-24 karakter: huruf kecil, angka, titik, garis bawah.");
  if (password.length < 8 || password.length > 72) fail(HOME, "Password owner 8-72 karakter.");

  const admin = createAdminClient();
  const { data: exists } = await admin.from("tenants").select("id").eq("slug", slug).maybeSingle();
  if (exists) fail(HOME, "Alamat toko itu sudah dipakai.");

  const { data: tenant, error: tenantError } = await admin.from("tenants").insert({ slug, name }).select("id").single();
  if (tenantError || !tenant) fail(HOME, "Gagal membuat toko.");

  const { error: settingsError } = await admin.from("store_settings").insert({ tenant_id: tenant.id, name });
  if (settingsError) {
    await admin.from("tenants").delete().eq("id", tenant.id);
    fail(HOME, "Gagal membuat pengaturan toko.");
  }

  const { data: user, error: userError } = await admin.auth.admin.createUser({
    email: usernameToEmail(username, slug), password, email_confirm: true,
  });
  if (userError || !user.user) {
    await admin.from("tenants").delete().eq("id", tenant.id); // cascade: pengaturan ikut terhapus
    fail(HOME, "Gagal membuat akun owner.");
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: user.user.id, tenant_id: tenant.id, username, full_name: ownerName, role: "owner",
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(user.user.id); // rollback supaya tidak ada akun yatim
    await admin.from("tenants").delete().eq("id", tenant.id);
    fail(HOME, "Gagal membuat profil owner.");
  }
  done(`${HOME}/${slug}`, `Toko dibuat. Kirim alamat, username, dan password ke owner.`);
}

async function tenantBySlug(slug: string) {
  if (!SLUG_RE.test(slug)) notFound();
  const { data } = await createAdminClient().from("tenants").select("id, slug").eq("slug", slug).maybeSingle();
  if (!data) notFound();
  return data as { id: string; slug: string };
}

export async function toggleTenant(fd: FormData) {
  await requirePlatformAdmin();
  const tenant = await tenantBySlug(str(fd, "slug"));
  const active = str(fd, "active") === "1";
  const { error } = await createAdminClient().from("tenants").update({ is_active: active }).eq("id", tenant.id);
  forgetTenant(tenant.slug);
  if (error) fail(`${HOME}/${tenant.slug}`, "Gagal mengubah status toko.");
  done(`${HOME}/${tenant.slug}`, active ? "Toko diaktifkan." : "Toko dinonaktifkan. Pelanggan dan staf tidak bisa membukanya.");
}

function seal(value: string, tenantId: string): string | null {
  try {
    return encryptSecret(value, tenantId);
  } catch (e) {
    console.error("[platform] enkripsi gagal:", e instanceof Error ? e.message : e);
    return null;
  }
}

export async function saveIntegrations(fd: FormData) {
  await requirePlatformAdmin();
  const tenant = await tenantBySlug(str(fd, "slug"));
  const back = `${HOME}/${tenant.slug}`;
  const admin = createAdminClient();

  const provider = str(fd, "payment_provider") === "midtrans" ? "midtrans" : "manual";
  const waRaw = str(fd, "wa_provider");
  const wa = waRaw === "fonnte" || waRaw === "webhook" ? waRaw : "none";

  const { data: current } = await admin.from("tenant_integrations").select("*").eq("tenant_id", tenant.id).maybeSingle();
  const patch: Record<string, unknown> = {
    tenant_id: tenant.id,
    midtrans_is_production: flag(fd, "midtrans_is_production"),
    wa_provider: wa,
    updated_at: new Date().toISOString(),
  };

  // Rahasia: kosong = pertahankan yang lama; isi = ganti; centang hapus = kosongkan.
  const secrets: [string, string, string, string][] = [
    ["midtrans_server_key", "midtrans_server_key_enc", "clear_midtrans_key", "kunci Midtrans"],
    ["wa_api_token", "wa_api_token_enc", "clear_wa_token", "token WhatsApp"],
    ["wa_webhook_secret", "wa_webhook_secret_enc", "clear_wa_secret", "secret webhook WhatsApp"],
  ];
  for (const [field, column, clearKey] of secrets) {
    const value = String(fd.get(field) ?? "").trim();
    if (flag(fd, clearKey)) patch[column] = null;
    else if (value) {
      const sealed = seal(value, tenant.id);
      if (!sealed) fail(back, "Kunci enkripsi (SECRETS_ENCRYPTION_KEY) belum diatur dengan benar di server.");
      patch[column] = sealed;
    }
  }

  const webhookUrl = str(fd, "wa_webhook_url");
  if (webhookUrl) {
    let ok = false;
    try { ok = new URL(webhookUrl).protocol === "https:"; } catch { /* tidak valid */ }
    if (!ok) fail(back, "URL webhook WhatsApp harus berupa alamat https yang valid.");
  }
  patch.wa_webhook_url = webhookUrl || null;

  const hasValue = (column: string) => (column in patch ? patch[column] !== null : !!current?.[column]);
  if (provider === "midtrans" && !hasValue("midtrans_server_key_enc")) fail(back, "Mode Midtrans butuh Server Key.");
  if (wa === "fonnte" && !hasValue("wa_api_token_enc")) fail(back, "WhatsApp Fonnte butuh token.");
  if (wa === "webhook" && !patch.wa_webhook_url) fail(back, "WhatsApp webhook butuh URL.");

  const { error } = await admin.from("tenant_integrations").upsert(patch, { onConflict: "tenant_id" });
  if (error) fail(back, "Gagal menyimpan integrasi.");
  const { error: tenantError } = await admin.from("tenants").update({ payment_provider: provider }).eq("id", tenant.id);
  forgetTenant(tenant.slug);
  if (tenantError) fail(back, "Gagal menyimpan mode pembayaran.");
  done(back, "Integrasi tersimpan.");
}

export async function resetOwnerPassword(fd: FormData) {
  await requirePlatformAdmin();
  const tenant = await tenantBySlug(str(fd, "slug"));
  const back = `${HOME}/${tenant.slug}`;
  const id = str(fd, "user_id");
  const password = String(fd.get("password") ?? "");
  if (!UUID.test(id)) fail(back, "Data tidak valid.");
  if (password.length < 8 || password.length > 72) fail(back, "Password 8-72 karakter.");

  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("id").eq("id", id).eq("tenant_id", tenant.id).eq("role", "owner").maybeSingle();
  if (!profile) fail(back, "Owner tidak ditemukan di toko ini.");
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) fail(back, "Gagal mengganti password.");
  done(back, "Password owner diganti.");
}
