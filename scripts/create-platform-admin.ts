// Membuat akun admin platform (kalian, pemilik sistem). Login di /platform di domain utama.
//   npx tsx --env-file=.env.local scripts/create-platform-admin.ts <email> <password>
// Setelah dibuat, tambahkan email itu ke PLATFORM_ADMIN_EMAILS di .env.local / Environment Variables Vercel.
import { createClient } from "@supabase/supabase-js";

async function main() {
  const [rawEmail, password] = process.argv.slice(2);
  const email = (rawEmail ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email tidak valid.");
  if (!password || password.length < 10) throw new Error("Password minimal 10 karakter.");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi.");

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw new Error(`Gagal membuat user: ${error.message}`);
  console.log(`Admin platform "${email}" dibuat.`);
  if (!(process.env.PLATFORM_ADMIN_EMAILS ?? "").toLowerCase().split(",").map((e) => e.trim()).includes(email)) {
    console.log(`PENTING: tambahkan ${email} ke PLATFORM_ADMIN_EMAILS supaya bisa masuk ke /platform.`);
  }
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
