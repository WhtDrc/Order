// Pemeriksa kesiapan Q-Order. Tidak mengubah apa pun dan tidak mencetak kunci rahasia.
//   npx tsx --env-file=.env.local scripts/doctor.ts

// Menjadikan file ini modul supaya nama-namanya tidak bentrok dengan skrip lain di folder scripts.
export {};

type Level = "ok" | "warn" | "fail";
const tally: Record<Level, number> = { ok: 0, warn: 0, fail: 0 };
const LABEL: Record<Level, string> = { ok: "OK    ", warn: "CEK   ", fail: "GAGAL " };

function say(level: Level, text: string, hint?: string) {
  tally[level] += 1;
  console.log(`${LABEL[level]}${text}${hint ? `\n       -> ${hint}` : ""}`);
}
const title = (t: string) => console.log(`\n== ${t}`);
const env = (k: string) => (process.env[k] ?? "").trim();

type Json = Record<string, unknown>;
const asObj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});

function keyRole(key: string): string | null {
  if (key.startsWith("sb_publishable_")) return "anon";
  if (key.startsWith("sb_secret_")) return "service_role";
  const parts = key.split(".");
  if (parts.length !== 3) return null;
  try {
    return String(asObj(JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"))).role ?? "") || null;
  } catch {
    return null;
  }
}

const url = env("NEXT_PUBLIC_SUPABASE_URL").replace(/\/+$/, "");
const anon = env("NEXT_PUBLIC_SUPABASE_ANON_KEY");
const service = env("SUPABASE_SERVICE_ROLE_KEY");

async function api(path: string, key: string, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { apikey: key, ...extra };
  if (!key.startsWith("sb_")) headers.authorization = `Bearer ${key}`;
  const res = await fetch(`${url}${path}`, { headers, signal: AbortSignal.timeout(10_000) });
  const text = await res.text();
  let json: unknown = null;
  try { json = JSON.parse(text); } catch { /* bukan JSON */ }
  return { res, json, text };
}

async function count(path: string): Promise<number | null> {
  const { res } = await api(`${path}${path.includes("?") ? "&" : "?"}select=id&limit=1`, service, { Prefer: "count=exact", Range: "0-0" });
  const total = res.headers.get("content-range")?.split("/")[1];
  return res.ok && total && total !== "*" ? Number(total) : null;
}

const TABLES = ["tenants", "tenant_integrations", "tenant_counters", "profiles", "store_settings", "dining_tables", "categories", "menu_items", "option_groups", "options", "po_periods", "orders", "order_items", "notification_log"];

async function main() {
  title("Komputer");
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major > 20 || (major === 20 && minor >= 9)) say("ok", `Node.js ${process.versions.node}`);
  else say("fail", `Node.js ${process.versions.node} terlalu lama`, "Pasang Node.js 20.9 atau lebih baru (versi LTS dari nodejs.org).");

  title("Isi .env.local");
  if (!url) say("fail", "NEXT_PUBLIC_SUPABASE_URL kosong", "Isi dengan https://KODE-PROJECT.supabase.co");
  else if (/supabase\.com\/dashboard/.test(url) || !/^https?:\/\//.test(url)) say("fail", "NEXT_PUBLIC_SUPABASE_URL salah: itu alamat dashboard, bukan alamat API", "Pakai https://KODE-PROJECT.supabase.co (kode project ada di akhir alamat dashboard).");
  else say("ok", "NEXT_PUBLIC_SUPABASE_URL berbentuk alamat API");

  const anonRole = keyRole(anon);
  const serviceRole = keyRole(service);
  if (!anon) say("fail", "NEXT_PUBLIC_SUPABASE_ANON_KEY kosong");
  else if (anonRole === "service_role") say("fail", "ANON_KEY berisi kunci RAHASIA (service_role): kunci tertukar", "Taruh kunci anon/publishable di ANON_KEY dan kunci rahasia hanya di SUPABASE_SERVICE_ROLE_KEY.");
  else say(anonRole === "anon" ? "ok" : "warn", anonRole === "anon" ? "ANON_KEY terbaca sebagai kunci anon" : "ANON_KEY tidak bisa dikenali jenisnya");
  if (!service) say("fail", "SUPABASE_SERVICE_ROLE_KEY kosong", "Dipakai server untuk membuat pesanan dan mengelola staf.");
  else if (serviceRole === "anon") say("fail", "SUPABASE_SERVICE_ROLE_KEY berisi kunci anon: kunci tertukar");
  else say(serviceRole === "service_role" ? "ok" : "warn", serviceRole === "service_role" ? "SERVICE_ROLE_KEY terbaca sebagai kunci rahasia" : "SERVICE_ROLE_KEY tidak bisa dikenali jenisnya");

  try { new Intl.DateTimeFormat("id-ID", { timeZone: env("STORE_TIMEZONE") || "Asia/Jakarta" }); say("ok", `Zona waktu toko: ${env("STORE_TIMEZONE") || "Asia/Jakarta (bawaan)"}`); }
  catch { say("fail", `STORE_TIMEZONE tidak valid: ${env("STORE_TIMEZONE")}`, "Contoh: Asia/Jakarta, Asia/Makassar, Asia/Jayapura"); }

  const root = env("NEXT_PUBLIC_ROOT_DOMAIN");
  if (!root) say("fail", "NEXT_PUBLIC_ROOT_DOMAIN kosong", "Domain utama tanpa https, mis. localhost:3000 atau tokoku.id. Tiap toko jadi subdomain-nya (kopibudi.tokoku.id).");
  else say("ok", `Domain utama: ${root}`);
  const secretsKey = env("SECRETS_ENCRYPTION_KEY");
  if (!secretsKey) say("fail", "SECRETS_ENCRYPTION_KEY kosong", "Dipakai mengenkripsi kunci Midtrans/WhatsApp tiap toko. Buat: node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\"");
  else if (Buffer.from(secretsKey, "base64").length !== 32) say("fail", "SECRETS_ENCRYPTION_KEY harus 32 byte (base64)");
  else say("ok", "SECRETS_ENCRYPTION_KEY valid (32 byte)");
  if (!env("PLATFORM_ADMIN_EMAILS")) say("warn", "PLATFORM_ADMIN_EMAILS kosong", "Isi email admin platform supaya bisa masuk ke /platform (buat akunnya dengan scripts/create-platform-admin.ts).");
  else say("ok", "PLATFORM_ADMIN_EMAILS terisi");

  if (tally.fail > 0) return; // perbaiki isi .env.local dulu sebelum menguji koneksi

  title("Supabase");
  try {
    const health = await api("/auth/v1/health", anon);
    if (health.res.ok && health.json) say("ok", "Server Supabase Auth terjangkau");
    else { say("fail", `Alamat tidak membalas sebagai API Supabase (HTTP ${health.res.status})`, "Cek NEXT_PUBLIC_SUPABASE_URL."); return; }

    const admin = await api("/auth/v1/admin/users?per_page=1", service);
    if (admin.res.ok) say("ok", "Kunci rahasia diterima Supabase");
    else say("fail", `Kunci rahasia ditolak (HTTP ${admin.res.status})`, "Salah salin, atau kunci lama sudah dinonaktifkan setelah dirotasi.");

    const settings = asObj((await api("/auth/v1/settings", anon)).json);
    if (settings.disable_signup === true) say("ok", "Pendaftaran publik dimatikan");
    else say("warn", "Pendaftaran publik masih AKTIF", "Authentication, Sign In / Providers, matikan Allow new users to sign up.");

    const missing: string[] = [];
    for (const t of TABLES) {
      const r = await api(`/rest/v1/${t}?select=*&limit=0`, service);
      if (r.res.status === 404) missing.push(t);
      else if (!r.res.ok) say("fail", `Tabel ${t} tidak bisa dibaca (HTTP ${r.res.status})`);
    }
    if (missing.length) { say("fail", `Tabel belum ada: ${missing.join(", ")}`, "Jalankan isi supabase/setup-all.sql di SQL Editor (database baru)."); return; }
    say("ok", `${TABLES.length} tabel ada`);

    const probes: [string, string][] = [["orders", "payment_ref,paid_via,estimated_ready_at,estimated_minutes"], ["menu_items", "prep_minutes"], ["order_items", "prep_minutes"], ["store_settings", "kitchen_slots"]];
    const stale = [];
    for (const [t, cols] of probes) if ((await api(`/rest/v1/${t}?select=${cols}&limit=0`, service)).res.status >= 400) stale.push(t);
    if (stale.length) say("fail", `Migrasi 0002 belum dijalankan (kolom baru belum ada di: ${stale.join(", ")})`, "Jalankan isi supabase/migrations/0002_payment_estimate.sql di SQL Editor.");
    else say("ok", "Migrasi 0002 (QRIS otomatis dan estimasi waktu) sudah terpasang");

    if ((await api("/rest/v1/orders?select=tenant_id&limit=0", service)).res.status >= 400) {
      say("fail", "Migrasi 0004 (multi-toko) belum dijalankan", "Jalankan isi supabase/setup-all.sql di SQL Editor (database baru), atau 0004_multitenant.sql setelah 0001-0003.");
      return;
    }
    say("ok", "Migrasi 0004 (multi-toko) sudah terpasang");
    if ((await api("/rest/v1/order_events?select=id&limit=0", service)).res.status >= 400) {
      say("fail", "Migrasi 0005 (struk dan catatan perubahan) belum dijalankan", "Tempel isi supabase/migrations/0005_audit_receipts.sql di SQL Editor lalu Run.");
      return;
    }
    say("ok", "Migrasi 0005 (struk dan catatan perubahan) sudah terpasang");
    if ((await api("/rest/v1/store_themes?select=tenant_id&limit=0", service)).res.status >= 400 || (await api("/rest/v1/menu_items?select=badge&limit=0", service)).res.status >= 400) {
      say("fail", "Migrasi 0006 (tampilan toko dan label menu) belum dijalankan", "Tempel isi supabase/migrations/0006_theme.sql di SQL Editor lalu Run.");
      return;
    }
    say("ok", "Migrasi 0006 (tampilan toko dan label menu) sudah terpasang");

    const buckets = (await api("/storage/v1/bucket", service)).json;
    const names = Array.isArray(buckets) ? buckets.map((b) => String(asObj(b).name)) : [];
    const lack = ["branding", "menu"].filter((b) => !names.includes(b));
    if (lack.length) say("fail", `Bucket penyimpanan belum ada: ${lack.join(", ")}`, "Jalankan 0001_schema.sql (bagian Storage) di SQL Editor.");
    else say("ok", "Bucket foto (branding, menu) ada");

    title("Toko (satu database, banyak toko)");
    const tenantRows = (await api("/rest/v1/tenants?select=id,slug,name,is_active,payment_provider", service)).json;
    const list = Array.isArray(tenantRows) ? tenantRows.map(asObj) : [];
    if (!list.length) say("warn", "Belum ada toko", "Masuk ke /platform sebagai admin platform lalu buat toko, atau pakai scripts/create-tenant.ts.");
    else say("ok", `Toko terdaftar: ${list.length}`);

    for (const t of list) {
      const id = String(t.id);
      const label = `${String(t.name)} (${String(t.slug)})`;
      if (t.is_active === false) say("warn", `${label}: NONAKTIF`);

      const owners = await count(`/rest/v1/profiles?tenant_id=eq.${id}&role=eq.owner&is_active=eq.true`);
      say(owners ? "ok" : "fail", owners ? `${label}: owner aktif ${owners}` : `${label}: belum ada owner aktif`);

      const settings = asObj((asObj(await api(`/rest/v1/store_settings?select=*&tenant_id=eq.${id}`, service)).json as unknown[])?.[0]);
      if (!settings.name) say("fail", `${label}: baris pengaturan toko tidak ada`);
      else {
        if (settings.is_open === false) say("warn", `${label}: ditandai TUTUP, pelanggan tidak bisa memesan`);
        if (!settings.accept_cash && !settings.accept_qris) say("fail", `${label}: tunai dan QRIS dua-duanya mati`);
        if (t.payment_provider !== "midtrans" && settings.accept_qris && !settings.qris_image_url) say("warn", `${label}: QRIS aktif tetapi gambar QRIS belum diunggah`);
      }
      if (!(await count(`/rest/v1/dining_tables?tenant_id=eq.${id}&is_active=eq.true`))) say("warn", `${label}: belum ada meja aktif`);
      if (!(await count(`/rest/v1/menu_items?tenant_id=eq.${id}`))) say("warn", `${label}: belum ada menu`);

      const integ = asObj((asObj(await api(`/rest/v1/tenant_integrations?select=midtrans_server_key_enc,wa_provider,wa_api_token_enc,wa_webhook_url&tenant_id=eq.${id}`, service)).json as unknown[])?.[0]);
      if (t.payment_provider === "midtrans" && !integ.midtrans_server_key_enc) say("fail", `${label}: mode Midtrans tetapi Server Key belum diisi`);
      if (integ.wa_provider === "fonnte" && !integ.wa_api_token_enc) say("fail", `${label}: WhatsApp Fonnte tetapi token kosong`);
      if (integ.wa_provider === "webhook" && !integ.wa_webhook_url) say("fail", `${label}: WhatsApp webhook tetapi URL kosong`);
    }

    // Hak akses: orang luar yang menembak database langsung (pakai anon key, tanpa lewat web) tidak boleh membaca tabel apa pun.
    // Pelanggan toko tidak terpengaruh: mereka memesan lewat web tanpa login, dan web membaca data lewat server.
    title("Keamanan antar toko");
    const leaks: string[] = [];
    for (const t of ["orders", "menu_items", "store_settings", "profiles", "tenants", "tenant_integrations"]) {
      const r = await api(`/rest/v1/${t}?select=*&limit=1`, anon);
      if (r.res.ok && Array.isArray(r.json) && r.json.length > 0) leaks.push(t);
    }
    if (leaks.length) say("fail", `Database bisa dibaca langsung dari luar (tanpa lewat web) untuk tabel: ${leaks.join(", ")}`, "Jalankan ulang 0004_multitenant.sql bagian RLS dan hak akses.");
    else say("ok", "Database tidak bisa dibaca langsung dari luar tanpa lewat web toko (pelanggan tetap bisa memesan seperti biasa)");
  } catch (e) {
    say("fail", `Gagal terhubung: ${e instanceof Error ? e.message : String(e)}`, "Cek koneksi internet, VPN, atau alamat Supabase.");
  }
}

main()
  .catch((e) => say("fail", `Error tak terduga: ${e instanceof Error ? e.message : String(e)}`))
  .finally(() => {
    console.log(`\nRingkasan: ${tally.ok} OK, ${tally.warn} perlu dicek, ${tally.fail} gagal.`);
    console.log(tally.fail ? "Perbaiki yang GAGAL dulu, lalu jalankan skrip ini lagi." : tally.warn ? "Siap dipakai. Cek yang bertanda CEK kalau relevan." : "Semua siap.");
    process.exit(tally.fail ? 1 : 0);
  });
