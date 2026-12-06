import "server-only";
import { after } from "next/server";
import { estimateMinutes, type WorkItem } from "@/lib/estimate";
import { notifyOrder } from "@/lib/notify-order";
import { cancelCharge } from "@/lib/payments";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPaymentContext } from "@/lib/tenant-config";

/**
 * `retry: true` = gagal sementara (database bermasalah), bukan konflik. Pemanggil seperti webhook
 * harus membalas error supaya gateway mengirim ulang, jangan dianggap selesai.
 */
export type ConfirmResult = { ok: true; already?: boolean } | { ok: false; error: string; retry?: boolean };

/**
 * Satu-satunya jalur menandai lunas: dipakai kasir (manual) dan webhook gateway (otomatis).
 * Idempoten: dipanggil dua kali tidak mengubah apa pun. Menghitung estimasi waktu siap dari
 * antrean dapur saat ini, lalu mengirim konfirmasi WhatsApp.
 * `tenantId` wajib: pesanan toko lain tidak bisa dikonfirmasi walau id-nya diketahui.
 * `actor` (kasir yang menekan Tandai lunas) dicatat di catatan perubahan; untuk gateway dikosongkan.
 */
export async function confirmPayment(orderId: string, via: "manual" | "gateway", tenantId: string, actor?: { id: string; name: string }): Promise<ConfirmResult> {
  const admin = createAdminClient();
  const { data: order, error: readError } = await admin
    .from("orders").select("id, status, payment_status, order_type, order_items(qty, prep_minutes)")
    .eq("id", orderId).eq("tenant_id", tenantId).maybeSingle();
  if (readError) {
    console.error("[confirm-payment] gagal membaca pesanan:", readError.message);
    return { ok: false, error: "Gagal membaca pesanan. Coba lagi.", retry: true };
  }
  if (!order) return { ok: false, error: "Pesanan tidak ditemukan." };
  if (order.payment_status === "paid") return { ok: true, already: true };
  if (order.status !== "awaiting_payment") return { ok: false, error: "Pesanan sudah berubah." };

  // PO diambil di hari lain, jadi tidak ikut antrean dapur dan tidak punya estimasi menit.
  let minutes: number | null = null;
  if (order.order_type !== "preorder") {
    const [{ data: ahead }, { data: store }] = await Promise.all([
      admin.from("orders").select("order_items(qty, prep_minutes)").eq("tenant_id", tenantId).eq("status", "preparing").neq("order_type", "preorder"),
      admin.from("store_settings").select("kitchen_slots").eq("tenant_id", tenantId).single(),
    ]);
    minutes = estimateMinutes(
      order.order_items as WorkItem[],
      (ahead ?? []).map((o: { order_items: WorkItem[] }) => o.order_items),
      store?.kitchen_slots ?? 2,
    );
  }

  const now = new Date();
  const { data, error } = await admin
    .from("orders")
    .update({
      status: "preparing", payment_status: "paid", paid_at: now.toISOString(), paid_via: via,
      estimated_minutes: minutes,
      estimated_ready_at: minutes === null ? null : new Date(now.getTime() + minutes * 60_000).toISOString(),
    })
    .eq("id", orderId).eq("tenant_id", tenantId).eq("status", "awaiting_payment")
    .select("id").maybeSingle();
  if (error) {
    console.error("[confirm-payment] gagal:", error.message);
    return { ok: false, error: "Gagal menyimpan. Coba lagi.", retry: true };
  }
  if (!data) return { ok: true, already: true }; // keduluan proses lain

  // Update ini lewat service role, jadi trigger database tidak tahu siapa kasirnya. Nama kasir ditempelkan di catatan perubahan.
  if (actor) {
    await admin.from("order_events").update({ actor_id: actor.id, actor_name: actor.name })
      .eq("order_id", orderId).eq("tenant_id", tenantId).in("kind", ["paid", "status"]).is("actor_id", null)
      .gte("created_at", new Date(now.getTime() - 10_000).toISOString());
  }
  after(() => notifyOrder(orderId, "paid"));
  return { ok: true };
}

/** Batalkan pesanan yang belum dibayar (QRIS kedaluwarsa atau gagal). Tidak menyentuh pesanan yang sudah lunas. */
export async function cancelUnpaid(orderId: string, reason: string, tenantId: string): Promise<void> {
  await createAdminClient()
    .from("orders").update({ status: "cancelled", cancel_reason: reason })
    .eq("id", orderId).eq("tenant_id", tenantId).eq("status", "awaiting_payment");
}

/** Lepas QR gateway milik pesanan yang dibatalkan sebelum dibayar (best effort). */
export async function releaseCharge(orderId: string, tenantId: string): Promise<void> {
  try {
    const { data } = await createAdminClient().from("orders").select("payment_ref, payment_status").eq("id", orderId).eq("tenant_id", tenantId).maybeSingle();
    if (data?.payment_ref && data.payment_status === "unpaid") await cancelCharge(await getPaymentContext(tenantId), data.payment_ref);
  } catch (e) {
    console.error("[release-charge] gagal:", e);
  }
}
