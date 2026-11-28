import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/**
 * Service role: MELEWATI RLS. Hanya untuk server (membuat pesanan pelanggan, kelola staf, notifikasi).
 * Selalu validasi input dan cek hak akses sebelum memakainya.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Env SUPABASE_SERVICE_ROLE_KEY belum diisi.");
  return createClient(env.supabaseUrl(), key, { auth: { autoRefreshToken: false, persistSession: false } });
}
