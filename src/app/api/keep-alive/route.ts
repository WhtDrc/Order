import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Dipanggil berkala oleh Vercel Cron (lihat "crons" di vercel.json) supaya Supabase
// paket gratis tidak di-pause karena tidak ada aktivitas selama 7 hari.
// Query sengaja sangat ringan: HEAD tanpa mengambil data, cukup "menyentuh" database.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // Kalau CRON_SECRET diisi, hanya Vercel Cron yang boleh memanggil (Vercel mengirim header ini otomatis).
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { error } = await createAdminClient().from("tenants").select("id", { head: true }).limit(1);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, at: new Date().toISOString() });
}
