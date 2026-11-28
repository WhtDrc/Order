// Membuat toko baru + akun owner lewat terminal (sama dengan form di /platform).
//   npx tsx --env-file=.env.local scripts/create-tenant.ts <slug> "<Nama Toko>" <username-owner> <password-owner> "<Nama Owner>"
import { createClient } from "@supabase/supabase-js";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;
const RESERVED = ["www", "app", "api", "admin", "platform", "login", "static", "mail", "support", "localhost"];

async function main() {
  const [rawSlug, name, rawUser, password, ...ownerParts] = process.argv.slice(2);
  const slug = (rawSlug ?? "").trim().toLowerCase();
  const username = (rawUser ?? "").trim().toLowerCase();
  const ownerName = ownerParts.join(" ").trim();

  if (!SLUG_RE.test(slug) || RESERVED.includes(slug)) throw new Error("Slug 3-30 karakter: huruf kecil, angka, strip (dan bukan kata yang dicadangkan).");
  if (!name?.trim()) throw new Error("Nama toko wajib diisi.");
  if (!/^[a-z0-9_.]{3,24}$/.test(username)) throw new Error("Username 3-24 karakter: huruf kecil, angka, _ atau .");
  if (!password || password.length < 8) throw new Error("Password minimal 8 karakter.");
  if (!ownerName) throw new Error("Nama owner wajib diisi.");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi.");
  const domain = process.env.STAFF_EMAIL_DOMAIN ?? "qorder.internal";
  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

  const { data: tenant, error: tenantError } = await admin.from("tenants").insert({ slug, name: name.trim() }).select("id").single();
  if (tenantError || !tenant) throw new Error(`Gagal membuat toko: ${tenantError?.message}`);

  const cleanup = () => admin.from("tenants").delete().eq("id", tenant.id); // cascade ke semua data toko ini
  const { error: settingsError } = await admin.from("store_settings").insert({ tenant_id: tenant.id, name: name.trim() });
  if (settingsError) { await cleanup(); throw new Error(`Gagal membuat pengaturan toko: ${settingsError.message}`); }

  const { data: user, error: userError } = await admin.auth.admin.createUser({ email: `${username}@${slug}.${domain}`, password, email_confirm: true });
  if (userError || !user.user) { await cleanup(); throw new Error(`Gagal membuat akun owner: ${userError?.message}`); }

  const { error: profileError } = await admin.from("profiles").insert({ id: user.user.id, tenant_id: tenant.id, username, full_name: ownerName, role: "owner" });
  if (profileError) {
    await admin.auth.admin.deleteUser(user.user.id); // rollback supaya tidak ada akun yatim
    await cleanup();
    throw new Error(`Gagal membuat profil owner: ${profileError.message}`);
  }
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
  console.log(`Toko "${name.trim()}" dibuat.\nAlamat : ${root.startsWith("localhost") ? "http" : "https"}://${slug}.${root}\nOwner  : ${username}`);
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
