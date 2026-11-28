import { NextResponse, after } from "next/server";
import { releaseCharge } from "@/lib/confirm-payment";
import { getPublicOrder } from "@/lib/public-order";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTenant } from "@/lib/tenant";

/** Pelanggan hanya boleh membatalkan sebelum dibayar. Setelah lunas, hubungi kasir. */
export async function POST(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const tenant = await getTenant();
  if (!tenant || !/^[a-f0-9]{32}$/.test(token)) return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });

  const { data } = await createAdminClient()
    .from("orders").update({ status: "cancelled", cancel_reason: "Dibatalkan pelanggan" })
    .eq("tenant_id", tenant.id).eq("order_token", token).eq("status", "awaiting_payment")
    .select("id").maybeSingle();
  if (!data) return NextResponse.json({ error: "Pesanan sudah dibayar atau sudah berubah." }, { status: 409 });

  after(() => releaseCharge(data.id, tenant.id)); // batalkan QR di gateway supaya tidak bisa dibayar lagi
  return NextResponse.json(await getPublicOrder(token, tenant.id));
}
