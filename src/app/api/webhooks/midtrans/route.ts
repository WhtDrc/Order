import { NextResponse } from "next/server";
import { cancelUnpaid, confirmPayment } from "@/lib/confirm-payment";
import { outcomeOf, verifySignature, type MidtransNotification } from "@/lib/payments/helpers";
import { fetchStatus } from "@/lib/payments/midtrans";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPaymentContext } from "@/lib/tenant-config";

/**
 * Notifikasi pembayaran dari Midtrans. Tiap toko memakai akun Midtrans sendiri. Daftarkan di Dashboard Midtrans toko,
 * Settings, Payment, Notification URL: https://ALAMAT-TOKO/api/webhooks/midtrans
 * Toko ditentukan dari pesanan (payment_ref), lalu tanda tangan diverifikasi dengan KUNCI TOKO ITU.
 * Balasan 200 = diterima. Selain itu Midtrans akan mencoba mengirim ulang.
 * Kegagalan database dibalas 503 (bukan 200) supaya pembayaran yang masuk tidak hilang diam-diam.
 */
export async function POST(request: Request) {
  let n: MidtransNotification;
  try {
    n = (await request.json()) as MidtransNotification;
  } catch {
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: order, error: orderError } = await admin
    .from("orders").select("id, total, payment_ref, tenant_id").eq("payment_ref", n.order_id ?? "").maybeSingle();
  if (orderError) {
    console.error("[midtrans] gagal membaca pesanan:", orderError.message);
    return NextResponse.json({ error: "Database tidak tersedia." }, { status: 503 }); // Midtrans akan mengirim ulang
  }
  if (!order) return NextResponse.json({ ok: true }); // bukan pesanan kita (mis. tes dari dashboard)

  const ctx = await getPaymentContext(order.tenant_id);
  if (ctx.provider !== "midtrans" || !ctx.midtrans) return NextResponse.json({ error: "Tidak aktif." }, { status: 404 });
  if (!verifySignature(n, ctx.midtrans.serverKey)) {
    return NextResponse.json({ error: "Tanda tangan tidak valid." }, { status: 403 });
  }

  // Sumber kebenaran adalah status resmi dari Midtrans, bukan isi notifikasi (mencegah notifikasi lama diputar ulang).
  let status;
  try {
    status = await fetchStatus(ctx.midtrans, order.payment_ref);
  } catch (e) {
    console.error("[midtrans] gagal cek status:", e);
    return NextResponse.json({ error: "Gagal memverifikasi." }, { status: 502 }); // Midtrans akan mengirim ulang
  }
  if (Number(status.gross_amount) !== order.total) {
    console.error(`[midtrans] nominal tidak cocok untuk pesanan ${order.id}: ${status.gross_amount} vs ${order.total}`);
    return NextResponse.json({ ok: true });
  }

  const outcome = outcomeOf(status.transaction_status, status.fraud_status);
  if (outcome === "paid") {
    const result = await confirmPayment(order.id, "gateway", order.tenant_id);
    if (!result.ok) {
      // Gagal sementara (database): minta Midtrans mengirim ulang, jangan dicatat sebagai konflik.
      if (result.retry) return NextResponse.json({ error: "Gagal menyimpan." }, { status: 503 });
      // Uang masuk tapi pesanan sudah dibatalkan/berubah: perlu ditangani manual (refund).
      console.error(`[midtrans] PERLU TINDAKAN: ${order.id} dibayar tetapi tidak bisa dikonfirmasi: ${result.error}`);
      await admin.from("notification_log").insert({ order_id: order.id, tenant_id: order.tenant_id, kind: "payment_conflict", status: "failed", detail: result.error });
    }
  } else if (outcome === "failed") {
    await cancelUnpaid(order.id, status.transaction_status === "expire" ? "QRIS kedaluwarsa" : "Pembayaran QRIS gagal", order.tenant_id);
  }
  return NextResponse.json({ ok: true });
}
