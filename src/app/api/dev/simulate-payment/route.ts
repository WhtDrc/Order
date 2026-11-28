import { NextResponse } from "next/server";
import { confirmPayment } from "@/lib/confirm-payment";
import { resolveProvider } from "@/lib/payments/provider";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTenant } from "@/lib/tenant";

/** Hanya untuk uji lokal (PAYMENT_PROVIDER=mock). Di build produksi selalu 404. */
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" || resolveProvider(null) !== "mock") {
    return NextResponse.json({ error: "Tidak aktif." }, { status: 404 });
  }

  const tenant = await getTenant();
  if (!tenant) return NextResponse.json({ error: "Toko tidak ditemukan." }, { status: 404 });

  const body = (await request.json().catch(() => null)) as { token?: string } | null;
  if (!body?.token || !/^[a-f0-9]{32}$/.test(body.token)) {
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  }

  const { data: order } = await createAdminClient()
    .from("orders")
    .select("id")
    .eq("tenant_id", tenant.id)
    .eq("order_token", body.token)
    .eq("payment_method", "qris")
    .eq("status", "awaiting_payment")
    .not("payment_ref", "is", null)
    .maybeSingle();
  if (!order) {
    return NextResponse.json({ error: "Tidak ada pesanan QRIS yang menunggu." }, { status: 409 });
  }

  const result = await confirmPayment(order.id, "gateway", tenant.id);
  return result.ok
    ? NextResponse.json({ ok: true })
    : NextResponse.json({ error: result.error }, { status: 409 });
}