import { NextResponse } from "next/server";
import { getPublicOrder } from "@/lib/public-order";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTenant } from "@/lib/tenant";

/** Pelanggan menandai "sudah bayar" (QRIS). Kasir tetap harus mengecek mutasi lalu menandai lunas. */
export async function POST(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const tenant = await getTenant();
  if (!tenant || !/^[a-f0-9]{32}$/.test(token)) return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });

  const { data } = await createAdminClient()
    .from("orders").update({ payment_claimed: true })
    .eq("tenant_id", tenant.id).eq("order_token", token).eq("status", "awaiting_payment").eq("payment_method", "qris")
    .select("id").maybeSingle();
  if (!data) return NextResponse.json({ error: "Pesanan tidak bisa diubah." }, { status: 409 });
  return NextResponse.json(await getPublicOrder(token, tenant.id));
}
